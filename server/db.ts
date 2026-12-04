import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import {
  BusinessDetails,
  DEFAULT_BUSINESS,
  PREDEFINED_BBQ_ITEMS,
  Quote,
  QuoteItem,
  isLegacySizzleBusiness,
} from '../src/types';
import {
  sanitizeBusinessDetails,
  sanitizeCatalogItems,
  sanitizeQuote,
} from './validation';

export interface DatabasePaths {
  dataDir: string;
  dbPath: string;
  backupDir: string;
}

export function resolveStoragePaths(): DatabasePaths {
  const customDbPath = process.env.DB_PATH?.trim();
  const customDataDir = process.env.DATA_DIR?.trim();

  // Default to a dedicated server-side storage folder outside dist/ (the public web root)
  const dataDir = customDbPath
    ? path.dirname(path.resolve(customDbPath))
    : customDataDir
    ? path.resolve(customDataDir)
    : path.resolve(process.cwd(), 'storage');

  const dbPath = customDbPath
    ? path.resolve(customDbPath)
    : path.join(dataDir, 'bbq-quotes.db');

  // Enforce that dbPath stays inside dataDir when constructed
  const resolvedDb = path.resolve(dbPath);
  if (!resolvedDb.startsWith(dataDir + path.sep) && resolvedDb !== path.join(dataDir, path.basename(resolvedDb))) {
    throw new Error('Invalid DB_PATH configuration');
  }

  const backupDir = path.join(dataDir, 'backups');

  return { dataDir, dbPath: resolvedDb, backupDir };
}

export const storagePaths = resolveStoragePaths();

// Ensure persistent server-side directories exist before opening SQLite
fs.mkdirSync(storagePaths.dataDir, { recursive: true });
fs.mkdirSync(storagePaths.backupDir, { recursive: true });

export const db = new Database(storagePaths.dbPath);

// Configure SQLite for multi-user concurrency, durability, and relational integrity
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

/**
 * Automatically create database schema on first start (idempotent across restarts/redeploys)
 */
function initializeSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS business_settings (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      abn TEXT,
      address TEXT NOT NULL,
      website TEXT NOT NULL,
      logo_url TEXT,
      tax_rate REAL NOT NULL DEFAULT 10,
      terms_and_conditions TEXT NOT NULL,
      account_name TEXT,
      account_number TEXT,
      bsb TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS catalog_items (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      unit_price REAL NOT NULL DEFAULT 0,
      is_taxable INTEGER NOT NULL DEFAULT 1,
      category TEXT NOT NULL,
      recommended_ratio REAL,
      unit_name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY,
      quote_number TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      quote_date TEXT,
      invoice_date TEXT,
      service_fee_percent REAL DEFAULT 0,
      customer_name TEXT NOT NULL DEFAULT '',
      customer_email TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL DEFAULT '',
      customer_address TEXT DEFAULT '',
      event_date TEXT NOT NULL DEFAULT '',
      event_time TEXT NOT NULL DEFAULT '13:00',
      guest_count INTEGER NOT NULL DEFAULT 30,
      location TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      business_snapshot TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_quotes_updated_at ON quotes(updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_quotes_quote_number ON quotes(quote_number);

    CREATE TABLE IF NOT EXISTS quote_items (
      id TEXT PRIMARY KEY,
      quote_id TEXT NOT NULL,
      description TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 0,
      unit_price REAL NOT NULL DEFAULT 0,
      is_taxable INTEGER NOT NULL DEFAULT 1,
      category TEXT NOT NULL DEFAULT 'other',
      recommended_ratio REAL,
      unit_name TEXT NOT NULL DEFAULT 'pcs',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_quote_items_quote_id ON quote_items(quote_id);

    CREATE TABLE IF NOT EXISTS backup_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
}

/**
 * Seeds default records ONLY on first initialization so existing data is never overwritten on restart/redeploy.
 */
function seedInitialDataIfEmpty(): void {
  const seedTx = db.transaction(() => {
    const now = new Date().toISOString();
    const today = now.split('T')[0];

    const settingsCount = db.prepare('SELECT COUNT(*) AS count FROM business_settings').get() as { count: number };
    if (settingsCount.count === 0) {
      db.prepare(`
        INSERT INTO business_settings (
          id, name, email, phone, abn, address, website, logo_url,
          tax_rate, terms_and_conditions, account_name, account_number, bsb, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        'default',
        DEFAULT_BUSINESS.name,
        DEFAULT_BUSINESS.email,
        DEFAULT_BUSINESS.phone,
        DEFAULT_BUSINESS.abn ?? '',
        DEFAULT_BUSINESS.address,
        DEFAULT_BUSINESS.website,
        DEFAULT_BUSINESS.logoUrl ?? '',
        DEFAULT_BUSINESS.taxRate,
        DEFAULT_BUSINESS.termsAndConditions,
        DEFAULT_BUSINESS.accountName ?? '',
        DEFAULT_BUSINESS.accountNumber ?? '',
        DEFAULT_BUSINESS.bsb ?? '',
        now
      );
    }

    const catalogCount = db.prepare('SELECT COUNT(*) AS count FROM catalog_items').get() as { count: number };
    if (catalogCount.count === 0) {
      const insertCat = db.prepare(`
        INSERT INTO catalog_items (
          id, description, unit_price, is_taxable, category, recommended_ratio, unit_name, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      PREDEFINED_BBQ_ITEMS.forEach((item, idx) => {
        insertCat.run(
          `cat-default-${idx}`,
          item.description,
          item.unitPrice,
          item.isTaxable ? 1 : 0,
          item.category,
          item.recommendedRatio ?? null,
          item.unitName,
          idx
        );
      });
    }

    const metaRow = db.prepare(`SELECT value FROM schema_meta WHERE key = 'initial_seed_completed'`).get() as
      | { value: string }
      | undefined;

    if (!metaRow) {
      const quotesCount = db.prepare('SELECT COUNT(*) AS count FROM quotes').get() as { count: number };
      if (quotesCount.count === 0) {
        const year = new Date().getFullYear();
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const eventDate = tomorrow.toISOString().split('T')[0];
        const starterId = `quote-${Date.now()}-seed`;

        db.prepare(`
          INSERT INTO quotes (
            id, quote_number, status, created_at, updated_at, quote_date, invoice_date,
            service_fee_percent, customer_name, customer_email, customer_phone, customer_address,
            event_date, event_time, guest_count, location, notes, business_snapshot
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          starterId,
          `BBQ-${year}-001`,
          'draft',
          today,
          today,
          today,
          today,
          0,
          'Community BBQ Gathering',
          '',
          '',
          '',
          eventDate,
          '13:00',
          30,
          'Queens Park, Margaret Street',
          'Standard catering menu. Vegetarian options requested.',
          JSON.stringify(DEFAULT_BUSINESS)
        );
      }

      db.prepare(`INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('initial_seed_completed', 'true')`).run();
    }
  });

  seedTx.immediate();
}

initializeSchema();
seedInitialDataIfEmpty();

// --- Helper Mappers ---

function mapBusinessRow(row: any): BusinessDetails {
  if (!row) return { ...DEFAULT_BUSINESS };
  const details: BusinessDetails = {
    name: row.name,
    email: row.email,
    phone: row.phone,
    abn: row.abn ?? DEFAULT_BUSINESS.abn,
    address: row.address,
    website: row.website,
    logoUrl: row.logo_url ?? DEFAULT_BUSINESS.logoUrl,
    taxRate: Number(row.tax_rate ?? DEFAULT_BUSINESS.taxRate),
    termsAndConditions: row.terms_and_conditions,
    accountName: row.account_name ?? DEFAULT_BUSINESS.accountName,
    accountNumber: row.account_number ?? DEFAULT_BUSINESS.accountNumber,
    bsb: row.bsb ?? DEFAULT_BUSINESS.bsb,
  };
  return isLegacySizzleBusiness(details) ? { ...DEFAULT_BUSINESS } : details;
}

function mapCatalogRow(row: any): QuoteItem {
  return {
    id: row.id,
    description: row.description,
    unitPrice: Number(row.unit_price),
    isTaxable: Boolean(row.is_taxable),
    category: row.category,
    recommendedRatio: row.recommended_ratio !== null && row.recommended_ratio !== undefined
      ? Number(row.recommended_ratio)
      : undefined,
    unitName: row.unit_name,
    quantity: 0,
  };
}

function mapQuoteRow(row: any, items: QuoteItem[]): Quote {
  let businessDetails: BusinessDetails = { ...DEFAULT_BUSINESS };
  try {
    const parsed = JSON.parse(row.business_snapshot);
    if (parsed && typeof parsed === 'object') {
      businessDetails = isLegacySizzleBusiness(parsed)
        ? { ...DEFAULT_BUSINESS }
        : { ...DEFAULT_BUSINESS, ...parsed };
    }
  } catch {
    businessDetails = { ...DEFAULT_BUSINESS };
  }

  return {
    id: row.id,
    quoteNumber: row.quote_number,
    status: row.status === 'invoice' ? 'invoice' : 'draft',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    quoteDate: row.quote_date || undefined,
    invoiceDate: row.invoice_date || undefined,
    serviceFeePercent: Number(row.service_fee_percent || 0),
    businessDetails,
    customerDetails: {
      name: row.customer_name || '',
      email: row.customer_email || '',
      phone: row.customer_phone || '',
      address: row.customer_address || '',
      quoteDate: row.quote_date || undefined,
      invoiceDate: row.invoice_date || undefined,
      eventDate: row.event_date || '',
      eventTime: row.event_time || '13:00',
      guestCount: Number(row.guest_count || 0),
      location: row.location || '',
      notes: row.notes || '',
    },
    items,
  };
}

function upsertQuoteInsideTransaction(quote: Quote): Quote {
  const safeBusiness = isLegacySizzleBusiness(quote.businessDetails)
    ? DEFAULT_BUSINESS
    : quote.businessDetails;

  // Ensure quoteNumber uniqueness when creating a new quote concurrently
  let resolvedQuoteNumber = quote.quoteNumber;
  const conflict = db
    .prepare('SELECT id FROM quotes WHERE quote_number = ? AND id != ?')
    .get(resolvedQuoteNumber, quote.id) as { id: string } | undefined;

  if (conflict) {
    let suffix = 2;
    while (
      db
        .prepare('SELECT id FROM quotes WHERE quote_number = ? AND id != ?')
        .get(`${quote.quoteNumber}-${suffix}`, quote.id)
    ) {
      suffix++;
    }
    resolvedQuoteNumber = `${quote.quoteNumber}-${suffix}`;
  }

  const finalQuote: Quote = {
    ...quote,
    quoteNumber: resolvedQuoteNumber,
    businessDetails: safeBusiness,
  };

  db.prepare(`
    INSERT INTO quotes (
      id, quote_number, status, created_at, updated_at, quote_date, invoice_date,
      service_fee_percent, customer_name, customer_email, customer_phone, customer_address,
      event_date, event_time, guest_count, location, notes, business_snapshot
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      quote_number = excluded.quote_number,
      status = excluded.status,
      updated_at = excluded.updated_at,
      quote_date = excluded.quote_date,
      invoice_date = excluded.invoice_date,
      service_fee_percent = excluded.service_fee_percent,
      customer_name = excluded.customer_name,
      customer_email = excluded.customer_email,
      customer_phone = excluded.customer_phone,
      customer_address = excluded.customer_address,
      event_date = excluded.event_date,
      event_time = excluded.event_time,
      guest_count = excluded.guest_count,
      location = excluded.location,
      notes = excluded.notes,
      business_snapshot = excluded.business_snapshot
  `).run(
    finalQuote.id,
    finalQuote.quoteNumber,
    finalQuote.status,
    finalQuote.createdAt,
    finalQuote.updatedAt,
    finalQuote.quoteDate ?? finalQuote.customerDetails.quoteDate ?? null,
    finalQuote.invoiceDate ?? finalQuote.customerDetails.invoiceDate ?? null,
    finalQuote.serviceFeePercent ?? 0,
    finalQuote.customerDetails.name,
    finalQuote.customerDetails.email,
    finalQuote.customerDetails.phone,
    finalQuote.customerDetails.address ?? '',
    finalQuote.customerDetails.eventDate,
    finalQuote.customerDetails.eventTime,
    finalQuote.customerDetails.guestCount,
    finalQuote.customerDetails.location,
    finalQuote.customerDetails.notes,
    JSON.stringify(finalQuote.businessDetails)
  );

  // Replace line items atomically inside the same IMMEDIATE transaction
  db.prepare('DELETE FROM quote_items WHERE quote_id = ?').run(finalQuote.id);

  const insertItem = db.prepare(`
    INSERT INTO quote_items (
      id, quote_id, description, quantity, unit_price, is_taxable,
      category, recommended_ratio, unit_name, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  finalQuote.items.forEach((item, idx) => {
    insertItem.run(
      `${finalQuote.id}__${item.id}__${idx}`,
      finalQuote.id,
      item.description,
      item.quantity,
      item.unitPrice,
      item.isTaxable ? 1 : 0,
      item.category,
      item.recommendedRatio ?? null,
      item.unitName,
      idx
    );
  });

  return finalQuote;
}

// --- Public Database Repository Methods ---

export function getSettings(): BusinessDetails {
  const row = db.prepare(`SELECT * FROM business_settings WHERE id = 'default'`).get();
  return mapBusinessRow(row);
}

export function updateSettings(input: unknown): BusinessDetails {
  const clean = sanitizeBusinessDetails(input);
  const safe = isLegacySizzleBusiness(clean) ? { ...DEFAULT_BUSINESS } : clean;
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO business_settings (
        id, name, email, phone, abn, address, website, logo_url,
        tax_rate, terms_and_conditions, account_name, account_number, bsb, updated_at
      ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        email = excluded.email,
        phone = excluded.phone,
        abn = excluded.abn,
        address = excluded.address,
        website = excluded.website,
        logo_url = excluded.logo_url,
        tax_rate = excluded.tax_rate,
        terms_and_conditions = excluded.terms_and_conditions,
        account_name = excluded.account_name,
        account_number = excluded.account_number,
        bsb = excluded.bsb,
        updated_at = excluded.updated_at
    `).run(
      safe.name,
      safe.email,
      safe.phone,
      safe.abn ?? '',
      safe.address,
      safe.website,
      safe.logoUrl ?? '',
      safe.taxRate,
      safe.termsAndConditions,
      safe.accountName ?? '',
      safe.accountNumber ?? '',
      safe.bsb ?? '',
      now
    );
  });

  tx.immediate();
  return safe;
}

export function getCatalog(): QuoteItem[] {
  const rows = db.prepare('SELECT * FROM catalog_items ORDER BY sort_order ASC, id ASC').all();
  return rows.map(mapCatalogRow);
}

export function updateCatalog(input: unknown): QuoteItem[] {
  const cleanItems = sanitizeCatalogItems(input);

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM catalog_items').run();
    const insertCat = db.prepare(`
      INSERT INTO catalog_items (
        id, description, unit_price, is_taxable, category, recommended_ratio, unit_name, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    cleanItems.forEach((item, idx) => {
      insertCat.run(
        item.id,
        item.description,
        item.unitPrice,
        item.isTaxable ? 1 : 0,
        item.category,
        item.recommendedRatio ?? null,
        item.unitName,
        idx
      );
    });
  });

  tx.immediate();
  return cleanItems;
}

export function getQuotes(): Quote[] {
  const tx = db.transaction(() => {
    const quoteRows = db.prepare('SELECT * FROM quotes ORDER BY updated_at DESC, rowid DESC').all() as any[];
    const itemRows = db.prepare('SELECT * FROM quote_items ORDER BY sort_order ASC, rowid ASC').all() as any[];

    const itemsByQuote = new Map<string, QuoteItem[]>();
    for (const row of itemRows) {
      // Recover original item ID if prefixed with quoteId__
      const prefix = `${row.quote_id}__`;
      let originalId = String(row.id);
      if (originalId.startsWith(prefix)) {
        const rest = originalId.slice(prefix.length);
        const lastIdx = rest.lastIndexOf('__');
        originalId = lastIdx > -1 ? rest.slice(0, lastIdx) : rest;
      }

      const mapped: QuoteItem = {
        id: originalId,
        description: row.description,
        quantity: Number(row.quantity),
        unitPrice: Number(row.unit_price),
        isTaxable: Boolean(row.is_taxable),
        category: row.category,
        recommendedRatio: row.recommended_ratio !== null && row.recommended_ratio !== undefined
          ? Number(row.recommended_ratio)
          : undefined,
        unitName: row.unit_name,
      };
      const list = itemsByQuote.get(row.quote_id) || [];
      list.push(mapped);
      itemsByQuote.set(row.quote_id, list);
    }

    return quoteRows.map((qRow) => mapQuoteRow(qRow, itemsByQuote.get(qRow.id) || []));
  });

  return tx();
}

export function getQuoteById(id: string): Quote | null {
  const tx = db.transaction(() => {
    const row = db.prepare('SELECT * FROM quotes WHERE id = ?').get(id) as any;
    if (!row) return null;

    const itemRows = db
      .prepare('SELECT * FROM quote_items WHERE quote_id = ? ORDER BY sort_order ASC, rowid ASC')
      .all(id) as any[];

    const prefix = `${id}__`;
    const items: QuoteItem[] = itemRows.map((itemRow) => {
      let originalId = String(itemRow.id);
      if (originalId.startsWith(prefix)) {
        const rest = originalId.slice(prefix.length);
        const lastIdx = rest.lastIndexOf('__');
        originalId = lastIdx > -1 ? rest.slice(0, lastIdx) : rest;
      }
      return {
        id: originalId,
        description: itemRow.description,
        quantity: Number(itemRow.quantity),
        unitPrice: Number(itemRow.unit_price),
        isTaxable: Boolean(itemRow.is_taxable),
        category: itemRow.category,
        recommendedRatio: itemRow.recommended_ratio !== null && itemRow.recommended_ratio !== undefined
          ? Number(itemRow.recommended_ratio)
          : undefined,
        unitName: itemRow.unit_name,
      };
    });

    return mapQuoteRow(row, items);
  });

  return tx();
}

export function saveQuote(input: unknown): Quote {
  const clean = sanitizeQuote(input);
  const tx = db.transaction(() => upsertQuoteInsideTransaction(clean));
  return tx.immediate();
}

export function deleteQuote(id: string): boolean {
  const tx = db.transaction(() => {
    const info = db.prepare('DELETE FROM quotes WHERE id = ?').run(id);
    return info.changes > 0;
  });
  return tx.immediate();
}

export function exportJsonBackup(): {
  version: string;
  exportDate: string;
  businessSettings: BusinessDetails;
  businessDetails: BusinessDetails;
  catalogItems: QuoteItem[];
  menuItems: QuoteItem[];
  quotes: Quote[];
} {
  const tx = db.transaction(() => {
    const businessSettings = getSettings();
    const catalogItems = getCatalog();
    const quotes = getQuotes();
    return {
      version: '1.0',
      exportDate: new Date().toISOString(),
      businessSettings,
      businessDetails: businessSettings,
      catalogItems,
      menuItems: catalogItems,
      quotes,
    };
  });
  return tx();
}

export function restoreJsonBackup(payload: any): {
  businessSettings: BusinessDetails;
  catalogItems: QuoteItem[];
  quotes: Quote[];
} {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.quotes)) {
    throw new Error('Invalid backup format: quotes array is required');
  }

  const rawBusiness = payload.businessSettings || payload.businessDetails;
  const business = rawBusiness
    ? sanitizeBusinessDetails(rawBusiness)
    : { ...DEFAULT_BUSINESS };
  const safeBusiness = isLegacySizzleBusiness(business) ? { ...DEFAULT_BUSINESS } : business;

  const rawCatalog = Array.isArray(payload.catalogItems)
    ? payload.catalogItems
    : Array.isArray(payload.menuItems)
    ? payload.menuItems
    : null;

  const catalog = rawCatalog
    ? sanitizeCatalogItems(rawCatalog)
    : PREDEFINED_BBQ_ITEMS.map((item, idx) => ({
        ...item,
        id: `cat-default-${idx}`,
        quantity: 0,
      }));

  const quotes = (payload.quotes as unknown[]).map((q) => sanitizeQuote(q));
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO business_settings (
        id, name, email, phone, abn, address, website, logo_url,
        tax_rate, terms_and_conditions, account_name, account_number, bsb, updated_at
      ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        email = excluded.email,
        phone = excluded.phone,
        abn = excluded.abn,
        address = excluded.address,
        website = excluded.website,
        logo_url = excluded.logo_url,
        tax_rate = excluded.tax_rate,
        terms_and_conditions = excluded.terms_and_conditions,
        account_name = excluded.account_name,
        account_number = excluded.account_number,
        bsb = excluded.bsb,
        updated_at = excluded.updated_at
    `).run(
      safeBusiness.name,
      safeBusiness.email,
      safeBusiness.phone,
      safeBusiness.abn ?? '',
      safeBusiness.address,
      safeBusiness.website,
      safeBusiness.logoUrl ?? '',
      safeBusiness.taxRate,
      safeBusiness.termsAndConditions,
      safeBusiness.accountName ?? '',
      safeBusiness.accountNumber ?? '',
      safeBusiness.bsb ?? '',
      now
    );

    db.prepare('DELETE FROM catalog_items').run();
    const insertCat = db.prepare(`
      INSERT INTO catalog_items (
        id, description, unit_price, is_taxable, category, recommended_ratio, unit_name, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    catalog.forEach((item, idx) => {
      insertCat.run(
        item.id,
        item.description,
        item.unitPrice,
        item.isTaxable ? 1 : 0,
        item.category,
        item.recommendedRatio ?? null,
        item.unitName,
        idx
      );
    });

    db.prepare('DELETE FROM quote_items').run();
    db.prepare('DELETE FROM quotes').run();
    for (const q of quotes) {
      upsertQuoteInsideTransaction(q);
    }
  });

  tx.immediate();

  return {
    businessSettings: safeBusiness,
    catalogItems: getCatalog(),
    quotes: getQuotes(),
  };
}

export function getDatabaseStats(): {
  quotesCount: number;
  catalogCount: number;
  dbSizeBytes: number;
} {
  const qCount = db.prepare('SELECT COUNT(*) AS count FROM quotes').get() as { count: number };
  const cCount = db.prepare('SELECT COUNT(*) AS count FROM catalog_items').get() as { count: number };
  let dbSizeBytes = 0;
  try {
    dbSizeBytes = fs.statSync(storagePaths.dbPath).size;
  } catch {
    dbSizeBytes = 0;
  }
  return {
    quotesCount: qCount.count,
    catalogCount: cCount.count,
    dbSizeBytes,
  };
}

export function closeDatabaseGracefully(): void {
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } catch (err) {
    console.warn('WAL checkpoint on close skipped:', err);
  }
  try {
    db.close();
  } catch (err) {
    console.warn('Error closing SQLite database:', err);
  }
}
