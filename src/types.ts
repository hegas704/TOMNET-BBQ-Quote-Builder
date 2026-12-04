/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface QuoteItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  isTaxable: boolean;
  category: 'meat' | 'bread' | 'sides' | 'drinks' | 'additional' | 'food' | 'beverage' | 'service' | 'rental' | 'other';
  recommendedRatio?: number; // per guest recommendation ratio
  unitName: string; // e.g. "pcs", "kg", "hrs", "flat"
}

export interface BusinessDetails {
  name: string;
  email: string;
  phone: string;
  abn?: string;
  address: string;
  website: string;
  logoUrl?: string;
  taxRate: number; // percentage, e.g. 8.5
  termsAndConditions: string; // customizable terms
  accountName?: string;
  accountNumber?: string;
  bsb?: string;
}

export interface CustomerDetails {
  name: string;
  email: string;
  phone: string;
  address?: string;
  quoteDate?: string;
  invoiceDate?: string;
  eventDate: string;
  eventTime: string;
  guestCount: number;
  location: string;
  notes: string;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  createdAt: string;
  updatedAt: string;
  quoteDate?: string;
  invoiceDate?: string;
  businessDetails: BusinessDetails;
  customerDetails: CustomerDetails;
  items: QuoteItem[];
  serviceFeePercent?: number; // legacy optional field
  status: 'draft' | 'invoice';
}

export const DEFAULT_BUSINESS: BusinessDetails = {
  name: "TOMNET BBQ Catering",
  email: "admin@tomnet.org.au",
  phone: "07 4638 9080",
  abn: "69 729 459 369",
  address: "223 Hume Street, Toowoomba QLD 4350",
  website: "www.tomnet.org.au",
  logoUrl: "https://tomnet.org.au/wp-content/uploads/2022/07/Tomnet_Logo_text_RGB_colour-transparentbgd.jpg",
  taxRate: 10,
  termsAndConditions: "• Prices quoted are valid for 14 days from date of quote creation.\n• Final confirmation of guest count is required 7 days prior to event date.\n• Payment terms: Net 7 days from invoice date.",
  accountName: "The Older Men's Network Inc.",
  accountNumber: "12345678",
  bsb: "064-786",
};

/**
 * Checks if a business details object contains legacy or placeholder 'Sizzle' data
 * that needs to be migrated to the current TOMNET BBQ Catering organization details.
 */
export function isLegacySizzleBusiness(details?: Partial<BusinessDetails> | null): boolean {
  if (!details || typeof details !== 'object') return false;
  const name = (details.name || '').toLowerCase();
  const email = (details.email || '').toLowerCase();
  const website = (details.website || '').toLowerCase();
  const address = (details.address || '').toLowerCase();
  const accountName = (details.accountName || '').toLowerCase();

  return (
    name.includes('sizzle') ||
    email.includes('sizzlesmoke') ||
    website.includes('sizzlesmoke') ||
    address.includes('pitmaster') ||
    address.includes('grillville') ||
    accountName.includes('sizzle')
  );
}

export const PREDEFINED_BBQ_ITEMS: Omit<QuoteItem, 'id' | 'quantity'>[] = [
  {
    description: "Premium Sausages (Beef & Pork)",
    unitPrice: 4.50,
    isTaxable: true,
    category: "meat",
    recommendedRatio: 1.5,
    unitName: "pcs",
  },
  {
    description: "Gourmet Beef Burgers (Angus)",
    unitPrice: 6.50,
    isTaxable: true,
    category: "meat",
    recommendedRatio: 1.2,
    unitName: "pcs",
  },
  {
    description: "Artisan Brioche Burger & Sausage Buns",
    unitPrice: 1.80,
    isTaxable: true,
    category: "bread",
    recommendedRatio: 1.3,
    unitName: "pcs",
  },
  {
    description: "Freshly Sliced White Onions",
    unitPrice: 12.00,
    isTaxable: true,
    category: "sides",
    recommendedRatio: 0.10, // 100g per guest
    unitName: "kg",
  },
  {
    description: "Smoked Pulled Pork (Slow-cooked 12h)",
    unitPrice: 28.00,
    isTaxable: true,
    category: "meat",
    recommendedRatio: 0.20, // 200g per guest
    unitName: "kg",
  },
  {
    description: "Zesty Shredded Coleslaw",
    unitPrice: 14.00,
    isTaxable: true,
    category: "sides",
    recommendedRatio: 0.15, // 150g per guest
    unitName: "kg",
  },
  {
    description: "Signature Hickory BBQ & Mustard Sauces",
    unitPrice: 12.00,
    isTaxable: true,
    category: "sides",
    recommendedRatio: 0.05, // flat approximation per guest bottle
    unitName: "bottles",
  },
  {
    description: "Premium Soft Drinks & Water (Chilled cans)",
    unitPrice: 2.50,
    isTaxable: true,
    category: "drinks",
    recommendedRatio: 1.5,
    unitName: "cans",
  },
  {
    description: "On-site Service Fee",
    unitPrice: 150.00,
    isTaxable: false,
    category: "additional",
    recommendedRatio: 0, // flat rate
    unitName: "flat",
  },
  {
    description: "Heavy-Duty BBQ Grill & Utensils Rental",
    unitPrice: 150.00,
    isTaxable: false,
    category: "additional",
    recommendedRatio: 0, // flat fee
    unitName: "flat",
  },
  {
    description: "Disposable Eco-friendly Plates & Cutlery",
    unitPrice: 1.50,
    isTaxable: true,
    category: "additional",
    recommendedRatio: 1.1,
    unitName: "sets",
  },
];
