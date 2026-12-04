import { BusinessDetails, CustomerDetails, Quote, QuoteItem, DEFAULT_BUSINESS } from '../src/types';

const ALLOWED_CATEGORIES = new Set<QuoteItem['category']>([
  'meat',
  'bread',
  'sides',
  'drinks',
  'additional',
  'food',
  'beverage',
  'service',
  'rental',
  'other',
]);

function asString(val: unknown, fallback = '', maxLen = 4000): string {
  if (typeof val !== 'string') return fallback;
  return val.slice(0, maxLen);
}

function asOptionalString(val: unknown, maxLen = 4000): string | undefined {
  if (typeof val !== 'string') return undefined;
  return val.slice(0, maxLen);
}

function asFiniteNumber(val: unknown, fallback = 0, min = -1_000_000_000, max = 1_000_000_000): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function asBoolean(val: unknown, fallback = true): boolean {
  if (typeof val === 'boolean') return val;
  if (val === 1 || val === '1' || val === 'true') return true;
  if (val === 0 || val === '0' || val === 'false') return false;
  return fallback;
}

export function sanitizeBusinessDetails(input: unknown): BusinessDetails {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid business settings payload');
  }
  const obj = input as Record<string, unknown>;
  return {
    name: asString(obj.name, DEFAULT_BUSINESS.name, 200),
    email: asString(obj.email, DEFAULT_BUSINESS.email, 200),
    phone: asString(obj.phone, DEFAULT_BUSINESS.phone, 80),
    abn: asOptionalString(obj.abn, 60) ?? DEFAULT_BUSINESS.abn,
    address: asString(obj.address, DEFAULT_BUSINESS.address, 400),
    website: asString(obj.website, DEFAULT_BUSINESS.website, 300),
    logoUrl: asOptionalString(obj.logoUrl, 1000) ?? DEFAULT_BUSINESS.logoUrl,
    taxRate: asFiniteNumber(obj.taxRate, DEFAULT_BUSINESS.taxRate, 0, 100),
    termsAndConditions: asString(obj.termsAndConditions, DEFAULT_BUSINESS.termsAndConditions, 8000),
    accountName: asOptionalString(obj.accountName, 200) ?? DEFAULT_BUSINESS.accountName,
    accountNumber: asOptionalString(obj.accountNumber, 80) ?? DEFAULT_BUSINESS.accountNumber,
    bsb: asOptionalString(obj.bsb, 40) ?? DEFAULT_BUSINESS.bsb,
  };
}

export function sanitizeQuoteItem(input: unknown, fallbackIdx = 0): QuoteItem {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid item payload');
  }
  const obj = input as Record<string, unknown>;
  const rawCategory = asString(obj.category, 'other', 40) as QuoteItem['category'];
  const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'other';

  const id = asString(obj.id, '', 120).trim() || `item-${Date.now()}-${fallbackIdx}`;
  const recRatio =
    obj.recommendedRatio === null || obj.recommendedRatio === undefined || obj.recommendedRatio === ''
      ? undefined
      : asFiniteNumber(obj.recommendedRatio, 0, 0, 100_000);

  return {
    id,
    description: asString(obj.description, '', 500),
    quantity: asFiniteNumber(obj.quantity, 0, 0, 1_000_000),
    unitPrice: asFiniteNumber(obj.unitPrice, 0, 0, 1_000_000),
    isTaxable: asBoolean(obj.isTaxable, true),
    category,
    recommendedRatio: recRatio,
    unitName: asString(obj.unitName, 'pcs', 40) || 'pcs',
  };
}

export function sanitizeCatalogItems(input: unknown): QuoteItem[] {
  if (!Array.isArray(input)) {
    throw new Error('Catalog payload must be an array');
  }
  if (input.length > 500) {
    throw new Error('Catalog exceeds maximum allowed items (500)');
  }
  return input.map((item, idx) => {
    const sanitized = sanitizeQuoteItem(item, idx);
    return {
      ...sanitized,
      id: sanitized.id.startsWith('item-') ? `cat-${Date.now()}-${idx}` : sanitized.id,
      quantity: sanitized.quantity || 0,
    };
  });
}

export function sanitizeCustomerDetails(input: unknown): CustomerDetails {
  const obj = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const today = new Date().toISOString().split('T')[0];

  return {
    name: asString(obj.name, '', 200),
    email: asString(obj.email, '', 200),
    phone: asString(obj.phone, '', 80),
    address: asOptionalString(obj.address, 400) ?? '',
    quoteDate: asOptionalString(obj.quoteDate, 40),
    invoiceDate: asOptionalString(obj.invoiceDate, 40),
    eventDate: asString(obj.eventDate, today, 40),
    eventTime: asString(obj.eventTime, '13:00', 40),
    guestCount: Math.round(asFiniteNumber(obj.guestCount, 0, 0, 1_000_000)),
    location: asString(obj.location, '', 400),
    notes: asString(obj.notes, '', 4000),
  };
}

export function sanitizeQuote(input: unknown): Quote {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid quote payload');
  }
  const obj = input as Record<string, unknown>;
  const today = new Date().toISOString().split('T')[0];

  const id = asString(obj.id, '', 120).trim();
  if (!id) {
    throw new Error('Quote id is required');
  }

  const quoteNumber = asString(obj.quoteNumber, '', 120).trim();
  if (!quoteNumber) {
    throw new Error('Quote number is required');
  }

  const rawStatus = asString(obj.status, 'draft', 20);
  const status: Quote['status'] = rawStatus === 'invoice' ? 'invoice' : 'draft';

  const itemsInput = Array.isArray(obj.items) ? obj.items : [];
  if (itemsInput.length > 500) {
    throw new Error('Quote exceeds maximum line items (500)');
  }

  const businessDetails = obj.businessDetails && typeof obj.businessDetails === 'object'
    ? sanitizeBusinessDetails(obj.businessDetails)
    : { ...DEFAULT_BUSINESS };

  const customerDetails = sanitizeCustomerDetails(obj.customerDetails);

  return {
    id,
    quoteNumber,
    createdAt: asString(obj.createdAt, today, 40) || today,
    updatedAt: asString(obj.updatedAt, today, 40) || today,
    quoteDate: asOptionalString(obj.quoteDate, 40) ?? customerDetails.quoteDate ?? today,
    invoiceDate: asOptionalString(obj.invoiceDate, 40) ?? customerDetails.invoiceDate,
    businessDetails,
    customerDetails,
    items: itemsInput.map((item, idx) => sanitizeQuoteItem(item, idx)),
    serviceFeePercent: asFiniteNumber(obj.serviceFeePercent, 0, 0, 100),
    status,
  };
}
