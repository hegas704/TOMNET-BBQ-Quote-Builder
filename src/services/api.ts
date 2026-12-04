import { Quote, BusinessDetails, DEFAULT_BUSINESS, PREDEFINED_BBQ_ITEMS, isLegacySizzleBusiness } from '../types';

const STORAGE_KEYS = {
  SETTINGS: 'bbq_quote_studio_business_settings',
  CATALOG: 'bbq_quote_studio_catalog_items',
  QUOTES: 'bbq_quote_studio_quotes',
};

// Initial default seed generator
function getInitialCatalog(): any[] {
  return PREDEFINED_BBQ_ITEMS.map((item, idx) => ({
    ...item,
    id: `cat-default-${idx}`,
  }));
}

function getInitialQuote(business: BusinessDetails): Quote {
  const safeBusiness = isLegacySizzleBusiness(business) ? DEFAULT_BUSINESS : business;
  const year = new Date().getFullYear();
  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const eventDate = tomorrow.toISOString().split('T')[0];

  return {
    id: `quote-${Date.now()}-seed`,
    quoteNumber: `BBQ-${year}-001`,
    createdAt: today,
    updatedAt: today,
    quoteDate: today,
    status: 'draft',
    serviceFeePercent: 0,
    businessDetails: safeBusiness,
    customerDetails: {
      name: '',
      email: '',
      phone: '',
      address: '',
      quoteDate: today,
      eventDate,
      eventTime: '13:00',
      guestCount: 30,
      location: '',
      notes: '',
    },
    items: [],
  };
}

export const api = {
  async getSettings(): Promise<BusinessDetails> {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object') {
          // If the user's browser still holds the legacy Sizzle placeholder from prior sessions,
          // overwrite and migrate to TOMNET defaults immediately.
          if (isLegacySizzleBusiness(parsed)) {
            localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_BUSINESS));
            return DEFAULT_BUSINESS;
          }
          return { ...DEFAULT_BUSINESS, ...parsed };
        }
      }
    } catch (e) {
      console.warn('Failed to read settings from browser storage:', e);
    }
    // Set and return defaults
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_BUSINESS));
    } catch (e) {
      // ignore
    }
    return DEFAULT_BUSINESS;
  },

  async updateSettings(details: BusinessDetails): Promise<BusinessDetails> {
    try {
      const safeDetails = isLegacySizzleBusiness(details) ? DEFAULT_BUSINESS : details;
      const merged = { ...DEFAULT_BUSINESS, ...safeDetails };
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
      return merged;
    } catch (e) {
      console.error('Failed to save settings to browser storage:', e);
      return details;
    }
  },

  async getCatalog(): Promise<any[]> {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.CATALOG);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to read catalog from browser storage:', e);
    }

    const defaultCatalog = getInitialCatalog();
    localStorage.setItem(STORAGE_KEYS.CATALOG, JSON.stringify(defaultCatalog));
    return defaultCatalog;
  },

  async updateCatalog(items: any[]): Promise<any[]> {
    try {
      localStorage.setItem(STORAGE_KEYS.CATALOG, JSON.stringify(items));
    } catch (e) {
      console.error('Failed to save catalog to browser storage:', e);
    }
    return items;
  },

  async getQuotes(): Promise<Quote[]> {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.QUOTES);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          let hasLegacy = false;
          const sanitizedQuotes = parsed.map((q: Quote) => {
            if (isLegacySizzleBusiness(q.businessDetails)) {
              hasLegacy = true;
              return {
                ...q,
                businessDetails: { ...DEFAULT_BUSINESS },
              };
            }
            return q;
          });

          if (hasLegacy) {
            localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(sanitizedQuotes));
          }
          return sanitizedQuotes;
        }
      }
    } catch (e) {
      console.warn('Failed to read quotes from browser storage:', e);
    }

    const business = await this.getSettings();
    const initialQuote = getInitialQuote(business);
    const quotesList = [initialQuote];
    localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(quotesList));
    return quotesList;
  },

  async getQuote(id: string): Promise<Quote> {
    const quotes = await this.getQuotes();
    const match = quotes.find((q) => q.id === id);
    if (!match) {
      throw new Error(`Quote not found: ${id}`);
    }
    return match;
  },

  async saveQuote(quote: Quote): Promise<Quote> {
    try {
      const quotes = await this.getQuotes();
      const idx = quotes.findIndex((q) => q.id === quote.id);
      let updatedList: Quote[];
      if (idx > -1) {
        updatedList = [...quotes];
        updatedList[idx] = quote;
      } else {
        updatedList = [quote, ...quotes];
      }
      localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(updatedList));
    } catch (e) {
      console.error('Failed to save quote to browser storage:', e);
    }
    return quote;
  },

  async saveQuotesList(quotes: Quote[]): Promise<Quote[]> {
    try {
      localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(quotes));
    } catch (e) {
      console.error('Failed to save quotes list to browser storage:', e);
    }
    return quotes;
  },

  async createQuote(quote: Quote): Promise<Quote> {
    return this.saveQuote(quote);
  },

  async deleteQuote(id: string): Promise<boolean> {
    try {
      const quotes = await this.getQuotes();
      const nextList = quotes.filter((q) => q.id !== id);
      localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(nextList));
      return true;
    } catch (e) {
      console.error('Failed to delete quote from browser storage:', e);
      return false;
    }
  },

  async getBackup(liveOverrides?: {
    businessSettings?: BusinessDetails;
    catalogItems?: any[];
    quotes?: Quote[];
  }): Promise<any> {
    // If live current session overrides are supplied, persist them immediately
    if (liveOverrides?.businessSettings) {
      await this.updateSettings(liveOverrides.businessSettings);
    }
    if (liveOverrides?.catalogItems) {
      await this.updateCatalog(liveOverrides.catalogItems);
    }
    if (liveOverrides?.quotes) {
      await this.saveQuotesList(liveOverrides.quotes);
    }

    const businessSettings = liveOverrides?.businessSettings || (await this.getSettings());
    const catalogItems = liveOverrides?.catalogItems || (await this.getCatalog());
    const quotes = liveOverrides?.quotes || (await this.getQuotes());

    return {
      version: '1.0',
      exportDate: new Date().toISOString(),
      businessSettings,
      businessDetails: businessSettings, // Alias for maximum backwards/cross-compatibility
      catalogItems,
      menuItems: catalogItems, // Alias for maximum backwards/cross-compatibility
      quotes,
    };
  },

  async restoreBackup(data: any): Promise<{
    businessSettings: BusinessDetails;
    catalogItems: any[];
    quotes: Quote[];
  }> {
    const rawBusiness = {
      ...DEFAULT_BUSINESS,
      ...(data.businessSettings || data.businessDetails || {}),
    };
    const business: BusinessDetails = isLegacySizzleBusiness(rawBusiness)
      ? DEFAULT_BUSINESS
      : rawBusiness;

    const catalog = Array.isArray(data.catalogItems)
      ? data.catalogItems
      : Array.isArray(data.menuItems)
      ? data.menuItems
      : getInitialCatalog();

    const rawQuotes: Quote[] = Array.isArray(data.quotes) ? data.quotes : [];
    const quotes: Quote[] = rawQuotes.map((q) => {
      if (isLegacySizzleBusiness(q.businessDetails)) {
        return {
          ...q,
          businessDetails: { ...DEFAULT_BUSINESS },
        };
      }
      return q;
    });

    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(business));
    localStorage.setItem(STORAGE_KEYS.CATALOG, JSON.stringify(catalog));
    localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(quotes));

    return {
      businessSettings: business,
      catalogItems: catalog,
      quotes,
    };
  },
};
