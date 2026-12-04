import { Quote, BusinessDetails, QuoteItem } from '../types';

export interface ServerBackupEntry {
  filename: string;
  sizeBytes: number;
  createdAt: string;
  triggerType: string;
}

export interface ServerBackupStatus {
  backups: ServerBackupEntry[];
  stats: {
    quotesCount: number;
    catalogCount: number;
    dbSizeBytes: number;
  };
}

const LEGACY_STORAGE_KEYS = {
  SETTINGS: 'bbq_quote_studio_business_settings',
  CATALOG: 'bbq_quote_studio_catalog_items',
  QUOTES: 'bbq_quote_studio_quotes',
};

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let errorMessage = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error) {
        errorMessage = errBody.error;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(errorMessage);
  }

  return res.json() as Promise<T>;
}

export const api = {
  async getSettings(): Promise<BusinessDetails> {
    return requestJson<BusinessDetails>('/api/settings');
  },

  async updateSettings(details: BusinessDetails): Promise<BusinessDetails> {
    return requestJson<BusinessDetails>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(details),
    });
  },

  async getCatalog(): Promise<QuoteItem[]> {
    return requestJson<QuoteItem[]>('/api/catalog');
  },

  async updateCatalog(items: QuoteItem[]): Promise<QuoteItem[]> {
    return requestJson<QuoteItem[]>('/api/catalog', {
      method: 'PUT',
      body: JSON.stringify(items),
    });
  },

  async getQuotes(): Promise<Quote[]> {
    return requestJson<Quote[]>('/api/quotes');
  },

  async getQuote(id: string): Promise<Quote> {
    return requestJson<Quote>(`/api/quotes/${encodeURIComponent(id)}`);
  },

  async saveQuote(quote: Quote): Promise<Quote> {
    return requestJson<Quote>(`/api/quotes/${encodeURIComponent(quote.id)}`, {
      method: 'PUT',
      body: JSON.stringify(quote),
    });
  },

  async createQuote(quote: Quote): Promise<Quote> {
    return requestJson<Quote>('/api/quotes', {
      method: 'POST',
      body: JSON.stringify(quote),
    });
  },

  async deleteQuote(id: string): Promise<boolean> {
    const res = await requestJson<{ deleted: boolean }>(`/api/quotes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.deleted;
  },

  async getBackup(liveOverrides?: {
    businessSettings?: BusinessDetails;
    catalogItems?: QuoteItem[];
    quotes?: Quote[];
  }): Promise<any> {
    if (liveOverrides?.businessSettings) {
      await this.updateSettings(liveOverrides.businessSettings);
    }
    if (liveOverrides?.catalogItems) {
      await this.updateCatalog(liveOverrides.catalogItems);
    }
    if (liveOverrides?.quotes) {
      for (const q of liveOverrides.quotes) {
        await this.saveQuote(q);
      }
    }
    return requestJson<any>('/api/backup');
  },

  async restoreBackup(data: any): Promise<{
    businessSettings: BusinessDetails;
    catalogItems: QuoteItem[];
    quotes: Quote[];
  }> {
    return requestJson<{
      businessSettings: BusinessDetails;
      catalogItems: QuoteItem[];
      quotes: Quote[];
    }>('/api/restore', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getServerBackups(): Promise<ServerBackupStatus> {
    return requestJson<ServerBackupStatus>('/api/backups');
  },

  async runServerBackup(): Promise<{ backup: ServerBackupEntry } & ServerBackupStatus> {
    return requestJson<{ backup: ServerBackupEntry } & ServerBackupStatus>('/api/backups/run', {
      method: 'POST',
    });
  },

  getServerBackupDownloadUrl(filename: string): string {
    return `/api/backups/download/${encodeURIComponent(filename)}`;
  },

  /**
   * One-time migration helper for browsers that previously stored data in localStorage.
   * Clears legacy localStorage keys after migrating non-empty quotes so localStorage is never used as primary storage.
   */
  async migrateLegacyLocalStorageIfPresent(existingServerQuotes: Quote[]): Promise<boolean> {
    try {
      const rawQuotes = window.localStorage.getItem(LEGACY_STORAGE_KEYS.QUOTES);
      const rawSettings = window.localStorage.getItem(LEGACY_STORAGE_KEYS.SETTINGS);
      const rawCatalog = window.localStorage.getItem(LEGACY_STORAGE_KEYS.CATALOG);

      if (!rawQuotes && !rawSettings && !rawCatalog) {
        return false;
      }

      const parsedQuotes: Quote[] = rawQuotes ? JSON.parse(rawQuotes) : [];
      const existingIds = new Set(existingServerQuotes.map((q) => q.id));

      // Only import legacy quotes that have actual user edits/items or don't exist on server yet
      const serverLooksSeedOnly =
        existingServerQuotes.length <= 1 &&
        (existingServerQuotes[0]?.items?.length ?? 0) === 0 &&
        existingServerQuotes[0]?.customerDetails?.name === 'Community BBQ Gathering';

      let migratedAny = false;

      if (Array.isArray(parsedQuotes) && parsedQuotes.length > 0) {
        for (const legacyQuote of parsedQuotes) {
          const isUneditedSeed =
            legacyQuote.id?.endsWith('-seed') &&
            (legacyQuote.items?.length ?? 0) === 0 &&
            (!legacyQuote.customerDetails?.name ||
              legacyQuote.customerDetails.name === 'Community BBQ Gathering');

          if (!existingIds.has(legacyQuote.id) && (!isUneditedSeed || !serverLooksSeedOnly)) {
            if (!isUneditedSeed) {
              await this.createQuote(legacyQuote);
              migratedAny = true;
            }
          }
        }
      }

      if (rawSettings && serverLooksSeedOnly) {
        const parsedSettings = JSON.parse(rawSettings);
        if (parsedSettings && typeof parsedSettings === 'object') {
          await this.updateSettings(parsedSettings);
        }
      }

      if (rawCatalog && serverLooksSeedOnly) {
        const parsedCatalog = JSON.parse(rawCatalog);
        if (Array.isArray(parsedCatalog) && parsedCatalog.length > 0) {
          await this.updateCatalog(parsedCatalog);
        }
      }

      // Retire legacy localStorage keys immediately
      window.localStorage.removeItem(LEGACY_STORAGE_KEYS.QUOTES);
      window.localStorage.removeItem(LEGACY_STORAGE_KEYS.SETTINGS);
      window.localStorage.removeItem(LEGACY_STORAGE_KEYS.CATALOG);

      return migratedAny;
    } catch {
      return false;
    }
  },
};
