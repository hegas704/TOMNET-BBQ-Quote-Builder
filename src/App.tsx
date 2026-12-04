/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Save,
  Copy,
  Printer,
  RotateCcw,
  CheckCircle,
  FileText,
  AlertCircle,
  Menu,
  FileDown,
  FileJson,
  Upload,
  Database,
  Loader2,
  Settings
} from 'lucide-react';
import html2pdf from 'html2pdf.js';

import {
  Quote,
  QuoteItem,
  BusinessDetails,
  CustomerDetails,
  DEFAULT_BUSINESS,
  PREDEFINED_BBQ_ITEMS,
  isLegacySizzleBusiness
} from './types';
import { api } from './services/api';

import Sidebar from './components/Sidebar';
import CustomerDetailsForm from './components/CustomerDetailsForm';
import QuoteItemsTable from './components/QuoteItemsTable';
import QuotePDFView from './components/QuotePDFView';
import BusinessDetailsModal from './components/BusinessDetailsModal';
import CatalogManagerModal from './components/CatalogManagerModal';
import SavedQuotesView from './components/SavedQuotesView';
import ServerBackupsModal from './components/ServerBackupsModal';

// Helper: Generates default quote with empty line items
const createNewBlankQuote = (business: BusinessDetails, existingQuotes: Quote[]): Quote => {
  const safeBusiness = isLegacySizzleBusiness(business) ? DEFAULT_BUSINESS : (business || DEFAULT_BUSINESS);
  const year = new Date().getFullYear();
  const quotesThisYear = existingQuotes.filter(q => q.quoteNumber.startsWith(`BBQ-${year}`));
  const nextNum = quotesThisYear.length + 1;
  const paddedNum = String(nextNum).padStart(3, '0');
  const quoteNumber = `BBQ-${year}-${paddedNum}`;

  const defaultGuestCount = 30;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateStr = tomorrow.toISOString().split('T')[0];

  return {
    id: `quote-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    quoteNumber,
    createdAt: new Date().toISOString().split('T')[0],
    updatedAt: new Date().toISOString().split('T')[0],
    quoteDate: new Date().toISOString().split('T')[0],
    invoiceDate: new Date().toISOString().split('T')[0],
    businessDetails: { ...safeBusiness },
    customerDetails: {
      name: '',
      email: '',
      phone: '',
      address: '',
      quoteDate: new Date().toISOString().split('T')[0],
      invoiceDate: new Date().toISOString().split('T')[0],
      eventDate: dateStr,
      eventTime: '13:00',
      guestCount: defaultGuestCount,
      location: '',
      notes: '',
    },
    items: [],
    serviceFeePercent: 0,
    status: 'draft',
  };
};

export default function App() {
  // Application settings and database states
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [activeQuote, setActiveQuote] = useState<Quote | null>(null);
  const [businessSettings, setBusinessSettings] = useState<BusinessDetails>(DEFAULT_BUSINESS);
  const [catalogItems, setCatalogItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // UI layouts states
  const [activeTab, setActiveTab] = useState<'builder' | 'saved'>('builder');
  const [isBusinessModalOpen, setIsBusinessModalOpen] = useState(false);
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false);
  const [isServerBackupsOpen, setIsServerBackupsOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Simple Notification Toast State
  const [toasts, setToasts] = useState<{ id: string; message: string; type: 'success' | 'info' | 'error' }[]>([]);

  const addToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  // Debounced quote save ref
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load configuration, catalog presets and quotes from server SQLite database on mount
  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        let [settingsRes, catalogRes, quotesRes] = await Promise.all([
          api.getSettings(),
          api.getCatalog(),
          api.getQuotes(),
        ]);

        // Perform safe one-time migration if browser still holds legacy localStorage records
        const migrated = await api.migrateLegacyLocalStorageIfPresent(quotesRes);
        if (migrated) {
          [settingsRes, catalogRes, quotesRes] = await Promise.all([
            api.getSettings(),
            api.getCatalog(),
            api.getQuotes(),
          ]);
          addToast("Migrated saved browser quotes into server SQLite database", "success");
        }

        if (settingsRes) {
          const safeSettings = isLegacySizzleBusiness(settingsRes) ? DEFAULT_BUSINESS : settingsRes;
          setBusinessSettings(safeSettings);
        }

        if (catalogRes && catalogRes.length > 0) {
          setCatalogItems(catalogRes);
        } else {
          const defaultCat: QuoteItem[] = PREDEFINED_BBQ_ITEMS.map((item, idx) => ({
            ...item,
            id: `cat-default-${idx}`,
            quantity: 0,
          }));
          setCatalogItems(defaultCat);
          api.updateCatalog(defaultCat).catch(console.error);
        }

        if (quotesRes && quotesRes.length > 0) {
          const sanitizedQuotes = quotesRes.map((q: Quote) => {
            if (isLegacySizzleBusiness(q.businessDetails)) {
              return { ...q, businessDetails: { ...DEFAULT_BUSINESS } };
            }
            return q;
          });
          setQuotes(sanitizedQuotes);
          setActiveQuote(sanitizedQuotes[0]);
        } else {
          const firstQuote = createNewBlankQuote(settingsRes || DEFAULT_BUSINESS, []);
          firstQuote.customerDetails.name = "Community BBQ Gathering";
          firstQuote.customerDetails.location = "Queens Park, Margaret Street";
          firstQuote.customerDetails.notes = "Standard catering menu. Vegetarian options requested.";

          const savedFirst = await api.createQuote(firstQuote).catch(() => firstQuote);
          setQuotes([savedFirst]);
          setActiveQuote(savedFirst);
        }
      } catch (err) {
        console.error("Error loading server database:", err);
        addToast("Failed to connect to server SQLite database", "error");
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, []);

  // Helper: Persist quote to server SQLite database with debounce
  const debouncedSaveQuoteToServer = (quoteToSave: Quote) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    setIsSaving(true);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await api.saveQuote(quoteToSave);
      } catch (err) {
        console.error("Failed to save quote to server database:", err);
        addToast("Failed to save changes to server database", "error");
      } finally {
        setIsSaving(false);
      }
    }, 250);
  };

  // Sync business settings
  const handleSaveBusinessSettings = async (updated: BusinessDetails) => {
    const cleanSettings: BusinessDetails = {
      ...DEFAULT_BUSINESS,
      ...updated,
    };
    setBusinessSettings(cleanSettings);

    try {
      await api.updateSettings(cleanSettings);
      addToast("Business defaults updated and saved", "success");
    } catch (err) {
      console.error("Failed to save business settings:", err);
      addToast("Failed to save business settings", "error");
    }

    // Also update current active quote's business settings if editable
    if (activeQuote) {
      const updatedQuote: Quote = {
        ...activeQuote,
        businessDetails: cleanSettings,
      };
      setActiveQuote(updatedQuote);
      updateQuoteInList(updatedQuote);
      try {
        await api.saveQuote(updatedQuote);
      } catch (e) {
        console.error("Failed to update active quote with business settings:", e);
      }
    }
  };

  const handleSaveCatalogItems = async (updated: any[]) => {
    setCatalogItems(updated);
    addToast("Catering item catalog saved", "success");
    try {
      await api.updateCatalog(updated);
    } catch (err) {
      console.error("Failed to update catalog:", err);
      addToast("Failed to update catalog", "error");
    }
  };

  const updateQuoteInList = (updatedQuote: Quote) => {
    setQuotes((prev) => {
      const idx = prev.findIndex((q) => q.id === updatedQuote.id);
      let nextList = [...prev];
      if (idx > -1) {
        nextList[idx] = updatedQuote;
      } else {
        nextList.push(updatedQuote);
      }
      return nextList;
    });
  };

  // Core Quote operations
  const handleCreateNewQuote = async () => {
    // Read freshest persisted settings to ensure we never use stale state
    let effectiveSettings = businessSettings;
    if (isLegacySizzleBusiness(effectiveSettings)) {
      effectiveSettings = DEFAULT_BUSINESS;
      setBusinessSettings(DEFAULT_BUSINESS);
    }
    try {
      const persisted = await api.getSettings();
      if (persisted && !isLegacySizzleBusiness(persisted)) {
        effectiveSettings = persisted;
      } else {
        effectiveSettings = DEFAULT_BUSINESS;
      }
    } catch (e) {
      console.warn("Could not reload latest settings:", e);
    }

    const newQuote = createNewBlankQuote(effectiveSettings, quotes);
    // Explicitly guarantee current line items is empty for a new quote
    newQuote.items = [];
    newQuote.businessDetails = { ...effectiveSettings };
    setActiveQuote(newQuote);
    setQuotes((prev) => [newQuote, ...prev]);
    setMobileTab('edit');
    setActiveTab('builder');
    addToast(`New Quote ${newQuote.quoteNumber} created with ${effectiveSettings.name}`, "info");

    try {
      const savedQuote = await api.createQuote(newQuote);
      if (savedQuote.quoteNumber !== newQuote.quoteNumber) {
        setActiveQuote(savedQuote);
        updateQuoteInList(savedQuote);
      }
    } catch (err) {
      console.error("Failed to save new quote:", err);
      addToast("Failed to save new quote", "error");
    }
  };

  const handleDuplicateQuote = async () => {
    if (!activeQuote) return;
    await handleDuplicateSpecificQuote(activeQuote, true);
  };

  const handleDuplicateSpecificQuote = async (targetQuote: Quote, makeActive = false) => {
    const year = new Date().getFullYear();
    const quotesThisYear = quotes.filter(q => q.quoteNumber.startsWith(`BBQ-${year}`));
    const nextNum = quotesThisYear.length + 1;
    const paddedNum = String(nextNum).padStart(3, '0');
    const quoteNumber = `BBQ-${year}-${paddedNum} (Copy)`;

    const safeBusiness = isLegacySizzleBusiness(targetQuote.businessDetails)
      ? businessSettings
      : targetQuote.businessDetails;

    const duplicated: Quote = {
      ...targetQuote,
      id: `quote-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      quoteNumber,
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0],
      status: 'draft',
      businessDetails: { ...safeBusiness },
    };

    setQuotes((prev) => [duplicated, ...prev]);
    if (makeActive) {
      setActiveQuote(duplicated);
      setActiveTab('builder');
    }
    addToast(`Duplicated to ${quoteNumber}`, "info");

    try {
      const savedCopy = await api.createQuote(duplicated);
      if (savedCopy.quoteNumber !== duplicated.quoteNumber) {
        updateQuoteInList(savedCopy);
        if (makeActive) {
          setActiveQuote(savedCopy);
        }
      }
    } catch (err) {
      console.error("Failed to save duplicated quote:", err);
      addToast("Failed to save duplicated quote", "error");
    }
  };

  const handleDeleteQuote = async (id: string) => {
    const nextList = quotes.filter((q) => q.id !== id);
    setQuotes(nextList);
    addToast("Quote deleted", "info");

    if (activeQuote?.id === id) {
      if (nextList.length > 0) {
        setActiveQuote(nextList[0]);
      } else {
        const fresh = createNewBlankQuote(businessSettings, []);
        setActiveQuote(fresh);
        setQuotes([fresh]);
        api.createQuote(fresh).catch(console.error);
      }
    }

    try {
      await api.deleteQuote(id);
    } catch (err) {
      console.error("Failed to delete quote:", err);
    }
  };

  const handleSelectQuote = (id: string) => {
    const match = quotes.find((q) => q.id === id);
    if (match) {
      setActiveQuote(match);
      setMobileTab('edit');
      setActiveTab('builder');
    }
  };

  // Active Quote Field changes
  const handleCustomerDetailsChange = (updatedCustomer: CustomerDetails) => {
    if (!activeQuote) return;

    const updatedQuote: Quote = {
      ...activeQuote,
      customerDetails: updatedCustomer,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    setActiveQuote(updatedQuote);
    updateQuoteInList(updatedQuote);
    debouncedSaveQuoteToServer(updatedQuote);
  };

  const handleItemsChange = (updatedItems: QuoteItem[]) => {
    if (!activeQuote) return;
    const updatedQuote: Quote = {
      ...activeQuote,
      items: updatedItems,
      updatedAt: new Date().toISOString().split('T')[0],
    };
    setActiveQuote(updatedQuote);
    updateQuoteInList(updatedQuote);
    debouncedSaveQuoteToServer(updatedQuote);
  };

  const handleStatusChange = async (status: Quote['status']) => {
    if (!activeQuote) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const updatedCustomer = {
      ...activeQuote.customerDetails,
      invoiceDate: activeQuote.customerDetails.invoiceDate || todayStr,
    };

    const updatedQuote: Quote = {
      ...activeQuote,
      status,
      invoiceDate: activeQuote.invoiceDate || todayStr,
      customerDetails: updatedCustomer,
      updatedAt: todayStr,
    };
    setActiveQuote(updatedQuote);
    updateQuoteInList(updatedQuote);
    debouncedSaveQuoteToServer(updatedQuote);
    addToast(`Quote status updated to ${status.toUpperCase()}`, "info");
  };

  const handleInvoiceDateChange = (invoiceDate: string) => {
    if (!activeQuote) return;
    const todayStr = new Date().toISOString().split('T')[0];
    const updatedCustomer = {
      ...activeQuote.customerDetails,
      invoiceDate,
    };
    const updatedQuote: Quote = {
      ...activeQuote,
      invoiceDate,
      customerDetails: updatedCustomer,
      updatedAt: todayStr,
    };
    setActiveQuote(updatedQuote);
    updateQuoteInList(updatedQuote);
    debouncedSaveQuoteToServer(updatedQuote);
  };

  // Printing & Document Exporting Engine
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleExportPDF = async () => {
    if (!activeQuote) return;
    const element = document.getElementById('quote-pdf-sheet');
    if (!element) {
      addToast("Quote preview element not found", "error");
      return;
    }

    setIsExportingPdf(true);
    addToast("Generating downloadable PDF document...", "info");

    try {
      const safeCustomerName = (activeQuote.customerDetails.name || 'Customer').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `Quote_${activeQuote.quoteNumber}_${safeCustomerName}.pdf`;

      const opt = {
        margin: 0.3,
        filename: filename,
        image: { type: 'jpeg' as const, quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          logging: false,
          onclone: (clonedDoc: Document) => {
            const styleTags = clonedDoc.querySelectorAll('style');
            styleTags.forEach((style) => {
              if (style.textContent && style.textContent.includes('oklch')) {
                style.textContent = style.textContent.replace(/oklch\([^)]*\)/gi, 'rgb(120, 120, 120)');
              }
            });

            const elementsWithStyle = clonedDoc.querySelectorAll('[style*="oklch"]');
            elementsWithStyle.forEach((el) => {
              const styleAttr = el.getAttribute('style');
              if (styleAttr) {
                el.setAttribute('style', styleAttr.replace(/oklch\([^)]*\)/gi, 'rgb(120, 120, 120)'));
              }
            });
          }
        },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' as const }
      };

      await html2pdf().set(opt).from(element).save();
      addToast("PDF exported successfully!", "success");
    } catch (error) {
      console.error("PDF export error:", error);
      addToast("Failed to generate PDF, opening print preview window...", "error");
      handlePrintQuote();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintQuote = () => {
    if (!activeQuote) return;
    const element = document.getElementById('quote-pdf-sheet');
    if (!element) {
      window.print();
      return;
    }

    const printWin = window.open('', '_blank');
    if (!printWin) {
      window.print();
      return;
    }

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Quote ${activeQuote.quoteNumber}</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            body { background: white; margin: 0; padding: 24px; font-family: system-ui, sans-serif; }
            @media print {
              body { padding: 0; }
              .no-print { display: none !important; }
            }
          </style>
        </head>
        <body>
          <div class="no-print" style="margin-bottom: 16px; text-align: right;">
            <button onclick="window.print()" style="padding: 8px 16px; background: #ea580c; color: white; border: none; border-radius: 4px; font-weight: bold; cursor: pointer;">
              Click Here to Print / Save as PDF
            </button>
          </div>
          <div>${element.outerHTML}</div>
        </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      try {
        printWin.print();
      } catch (e) {
        // Fallback
      }
    }, 400);
  };

  const handleExportBackup = async () => {
    try {
      // 1. Clear any active debounced save timeout
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }

      // 2. Synchronize current active quote into the quotes array
      const syncedQuotes = (() => {
        if (!activeQuote) return quotes;
        const idx = quotes.findIndex((q) => q.id === activeQuote.id);
        if (idx > -1) {
          const next = [...quotes];
          next[idx] = activeQuote;
          return next;
        }
        return [activeQuote, ...quotes];
      })();

      // 3. Obtain full consolidated backup with live session state and immediately persist
      const liveBackup = await api.getBackup({
        businessSettings,
        catalogItems,
        quotes: syncedQuotes,
      });

      const blob = new Blob([JSON.stringify(liveBackup, null, 2)], { type: 'application/json' });
      const blobUrl = URL.createObjectURL(blob);
      const exportFileDefaultName = `bbq_quotes_backup_${new Date().toISOString().split('T')[0]}.json`;

      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', blobUrl);
      linkElement.setAttribute('download', exportFileDefaultName);
      document.body.appendChild(linkElement);
      linkElement.click();
      document.body.removeChild(linkElement);
      URL.revokeObjectURL(blobUrl);

      addToast("Full backup (quotes, settings, catalog) downloaded successfully", "success");
    } catch (e) {
      console.error("Failed to export backup:", e);
      addToast("Failed to export backup", "error");
    }
  };

  const handleExportQuoteJSON = () => {
    if (!activeQuote) return;
    try {
      const quoteWithBusiness: Quote = {
        ...activeQuote,
        businessDetails: activeQuote.businessDetails || businessSettings,
      };
      const dataStr = JSON.stringify(quoteWithBusiness, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
      const safeCustomerName = (activeQuote.customerDetails.name || 'Customer').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `Quote_${activeQuote.quoteNumber}_${safeCustomerName}.json`;

      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', dataUri);
      linkElement.setAttribute('download', filename);
      linkElement.click();
      addToast(`Exported all fields for ${activeQuote.quoteNumber} to JSON!`, "success");
    } catch (e) {
      addToast("Failed to export quote JSON", "error");
    }
  };

  const handleImportQuoteJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = async (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (parsed && (parsed.quoteNumber || parsed.customerDetails || parsed.items)) {
            const importedQuote: Quote = {
              ...parsed,
              id: parsed.id || `quote-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              businessDetails: (parsed.businessDetails && !isLegacySizzleBusiness(parsed.businessDetails))
                ? parsed.businessDetails
                : businessSettings,
              customerDetails: parsed.customerDetails || {
                name: '', email: '', phone: '', address: '', eventDate: '', eventTime: '12:00', guestCount: 0, location: '', notes: ''
              },
              items: Array.isArray(parsed.items) ? parsed.items : [],
              quoteNumber: parsed.quoteNumber || `BBQ-${new Date().getFullYear()}-001`,
              status: parsed.status || 'draft',
              updatedAt: new Date().toISOString().split('T')[0],
            };

            setQuotes((prev) => {
              const existingIdx = prev.findIndex((q) => q.id === importedQuote.id || q.quoteNumber === importedQuote.quoteNumber);
              let nextList = [...prev];
              if (existingIdx > -1) {
                nextList[existingIdx] = importedQuote;
              } else {
                nextList = [importedQuote, ...prev];
              }
              return nextList;
            });
            setActiveQuote(importedQuote);
            await api.saveQuote(importedQuote);
            addToast(`Successfully imported quote ${importedQuote.quoteNumber}!`, "success");
          } else if (parsed && Array.isArray(parsed.quotes)) {
            handleImportBackup(e);
          } else {
            addToast("Invalid JSON quote format", "error");
          }
        } catch (error) {
          addToast("Failed to parse quote JSON file", "error");
        }
        e.target.value = '';
      };
    }
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = async (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (parsed && Array.isArray(parsed.quotes)) {
            const restoreRes = await api.restoreBackup(parsed);

            if (restoreRes.businessSettings) {
              setBusinessSettings(restoreRes.businessSettings);
            }
            if (restoreRes.catalogItems) {
              setCatalogItems(restoreRes.catalogItems);
            }
            if (restoreRes.quotes) {
              setQuotes(restoreRes.quotes);
              if (restoreRes.quotes.length > 0) {
                setActiveQuote(restoreRes.quotes[0]);
              }
            }

            addToast(`Successfully imported ${parsed.quotes.length} quotes!`, "success");
          } else {
            addToast("Invalid backup file format", "error");
          }
        } catch (error) {
          addToast("Failed to parse backup JSON file", "error");
        }
      };
    }
  };

  // Reset actual editor state
  const handleResetQuote = async () => {
    if (!activeQuote) return;
    if (window.confirm("Reset active quote fields and delete all items? This cannot be undone.")) {
      const blanked = createNewBlankQuote(businessSettings, quotes);
      blanked.quoteNumber = activeQuote.quoteNumber;
      blanked.id = activeQuote.id;
      setActiveQuote(blanked);
      updateQuoteInList(blanked);
      addToast("Catering quote reset", "info");
      await api.saveQuote(blanked).catch(console.error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-900 text-slate-100">
        <div className="flex flex-col items-center space-y-4">
          <div className="p-4 bg-slate-800 border border-slate-700 rounded-lg shadow-xl flex items-center space-x-3">
            <Loader2 className="w-6 h-6 text-orange-500 animate-spin" />
            <div className="text-left">
              <p className="text-sm font-bold text-slate-100">BBQ Quote Studio</p>
              <p className="text-xs text-slate-400">Loading quotes, menu items, and business defaults...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden font-sans select-none" id="app-root-container">

      {/* Dynamic Animated Toasts Alert Notification Tray */}
      <div className="fixed top-4 right-4 z-50 space-y-2 pointer-events-none" id="toasts-tray">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.15 } }}
              className={`flex items-center space-x-2.5 px-4 py-3 rounded-md shadow-lg border text-xs font-semibold max-w-sm pointer-events-auto ${
                toast.type === 'success' ? 'bg-emerald-900 border-emerald-800 text-emerald-50' :
                toast.type === 'error' ? 'bg-rose-900 border-rose-800 text-rose-50' :
                'bg-slate-900 border-slate-800 text-slate-50'
              }`}
              id={`toast-alert-${toast.id}`}
            >
              {toast.type === 'success' && <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />}
              {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
              {toast.type === 'info' && <FileText className="w-4 h-4 text-slate-400 shrink-0" />}
              <span>{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Main Layout Split Container */}
      <div className="flex w-full h-full overflow-hidden" id="main-content-layout">

        {/* Sidebar container */}
        <AnimatePresence initial={false}>
          {isSidebarOpen && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              className="h-full overflow-hidden shrink-0"
              id="sidebar-container-motion"
            >
              <Sidebar
                quotes={quotes}
                activeQuoteId={activeQuote?.id || null}
                currentTab={activeTab}
                onSwitchTab={setActiveTab}
                onSelectQuote={handleSelectQuote}
                onNewQuote={handleCreateNewQuote}
                onDeleteQuote={handleDeleteQuote}
                onOpenBusinessSettings={() => setIsBusinessModalOpen(true)}
                onExportData={handleExportBackup}
                onImportData={handleImportBackup}
                onOpenServerBackups={() => setIsServerBackupsOpen(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Saved Quotes Page View */}
        {activeTab === 'saved' ? (
          <SavedQuotesView
            quotes={quotes}
            activeQuoteId={activeQuote?.id || null}
            onSelectQuote={handleSelectQuote}
            onNewQuote={handleCreateNewQuote}
            onDuplicateQuote={handleDuplicateSpecificQuote}
            onDeleteQuote={handleDeleteQuote}
          />
        ) : activeQuote ? (
          /* Workspace Block (Editor + Preview) */
          <div className="flex-1 flex flex-col h-full bg-slate-50 overflow-hidden" id="workspace-wrapper">

            {/* Top Workspace Header (Controls, Statuses, Export, Print) */}
            <div className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0 no-print" id="workspace-top-bar">

              {/* Left Segment: Toggle Menu, Title & Quote Number */}
              <div className="flex items-center space-x-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="p-1.5 hover:bg-slate-100 rounded-sm text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  title="Toggle Saved Quotes Sidebar"
                  id="toggle-sidebar-trigger"
                >
                  <Menu className="w-4 h-4" />
                </button>

                {/* Main View Tab Switcher */}
                <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-sm border border-slate-200" id="main-nav-tabs">
                  <button
                    type="button"
                    onClick={() => setActiveTab('builder')}
                    className={`px-3 py-1.5 rounded-xs text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer ${
                      activeTab === 'builder'
                        ? 'bg-white text-slate-900 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    id="nav-tab-builder"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Quote Editor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('saved')}
                    className={`px-3 py-1.5 rounded-xs text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer ${
                      activeTab === 'saved'
                        ? 'bg-white text-slate-900 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    id="nav-tab-saved"
                  >
                    <Database className="w-3.5 h-3.5 text-orange-600" />
                    <span>Saved Quotes ({quotes.length})</span>
                  </button>
                </div>

                <div className="border-l border-slate-200 pl-3 hidden md:block">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-sm">
                      {activeQuote.quoteNumber}
                    </span>
                    <span className="text-slate-300">/</span>
                    <span className="text-xs font-semibold text-slate-400 font-mono uppercase">
                      Last edited: {activeQuote.updatedAt}
                    </span>
                    {isSaving && (
                      <span className="text-[10px] font-mono text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded-xs flex items-center gap-1">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" /> saving...
                      </span>
                    )}
                  </div>
                  <h2 className="text-sm font-bold text-slate-800 tracking-tight mt-0.5 truncate max-w-xs md:max-w-md">
                    {activeQuote.customerDetails.name || "Draft Catering Quote"}
                  </h2>
                </div>
              </div>

              {/* Right Segment: Quote Statuses Selector & Workflow Actions */}
              <div className="flex flex-wrap items-center gap-3 justify-end w-full sm:w-auto" id="workspace-actions">
                {/* Status Picker */}
                <div className="flex items-center space-x-1.5 bg-slate-100 p-0.5 rounded-sm border border-slate-200" id="status-picker-wrapper">
                  {(['draft', 'invoice'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => handleStatusChange(status)}
                      className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded-xs transition-all cursor-pointer ${
                        activeQuote.status === status
                          ? status === 'invoice' ? 'bg-amber-600 text-white shadow-2xs' :
                            'bg-slate-800 text-white shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                      id={`status-selector-${status}`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                {/* Vertical Divider */}
                <div className="h-6 w-[1px] bg-slate-200 hidden md:block" />

                {/* Primary Button Operations */}
                <div className="flex items-center space-x-1.5">
                  <button
                    onClick={handleDuplicateQuote}
                    className="p-1.5 text-slate-600 hover:text-slate-950 bg-white border border-slate-200 hover:border-slate-400 rounded-sm text-xs font-semibold transition-colors flex items-center space-x-1 shadow-2xs cursor-pointer"
                    title="Duplicate active quote"
                    id="action-duplicate-btn"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">Duplicate</span>
                  </button>

                  <button
                    onClick={handleResetQuote}
                    className="p-1.5 text-slate-600 hover:text-rose-600 bg-white border border-slate-200 hover:border-rose-200 hover:bg-rose-50/30 rounded-sm text-xs font-semibold transition-colors flex items-center space-x-1 shadow-2xs cursor-pointer"
                    title="Clear active quote"
                    id="action-clear-btn"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">Clear</span>
                  </button>

                  <button
                    onClick={handleExportQuoteJSON}
                    className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-sm text-xs font-semibold transition-colors flex items-center space-x-1.5 shadow-2xs cursor-pointer"
                    title="Export quote details as JSON file to reupload and edit later"
                    id="action-export-json-btn"
                  >
                    <FileJson className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Export JSON</span>
                  </button>

                  <label
                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-sm text-xs font-semibold transition-colors flex items-center space-x-1.5 shadow-2xs cursor-pointer select-none"
                    title="Import/Upload a saved quote JSON file to modify fields"
                    id="action-import-json-btn"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-600" />
                    <span>Import JSON</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportQuoteJSON}
                      className="hidden"
                      id="import-quote-file-input"
                    />
                  </label>

                  <button
                    onClick={handleExportPDF}
                    disabled={isExportingPdf}
                    className="px-2.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-sm text-xs font-semibold transition-colors flex items-center space-x-1.5 shadow-xs cursor-pointer disabled:opacity-60"
                    title="Export Quote directly as downloadable PDF document"
                    id="action-export-pdf-btn"
                  >
                    <FileDown className="w-3.5 h-3.5" strokeWidth={2.5} />
                    <span>{isExportingPdf ? 'Exporting...' : 'Export PDF'}</span>
                  </button>

                  <button
                    onClick={handlePrintQuote}
                    className="p-1.5 text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-400 rounded-sm text-xs font-semibold transition-colors flex items-center space-x-1 shadow-2xs cursor-pointer"
                    title="Print quote in a new window"
                    id="action-print-btn"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Print</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile Tab Toggles (Visible only on small screens) */}
            <div className="bg-white border-b border-slate-200 p-2 flex sm:hidden justify-between space-x-2 shrink-0 no-print" id="mobile-tabs-container">
              <button
                type="button"
                onClick={() => setMobileTab('edit')}
                className={`flex-1 py-2 text-center text-xs font-bold uppercase tracking-wider rounded-xs transition-colors cursor-pointer ${
                  mobileTab === 'edit'
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-50 text-slate-500 border border-slate-200'
                }`}
                id="mobile-tab-edit-trigger"
              >
                Catering Details
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('preview')}
                className={`flex-1 py-2 text-center text-xs font-bold uppercase tracking-wider rounded-xs transition-colors cursor-pointer ${
                  mobileTab === 'preview'
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-50 text-slate-500 border border-slate-200'
                }`}
                id="mobile-tab-preview-trigger"
              >
                Quote Preview
              </button>
            </div>

            {/* Core Workspace Panels Layout */}
            <div className="flex-1 flex overflow-hidden relative" id="workspace-panels-grid">

              {/* LEFT COLUMN: Editing Workspace (Customer details, items, sliders) */}
              <div
                className={`flex-1 overflow-y-auto p-6 space-y-6 no-print ${
                  mobileTab === 'edit' ? 'block' : 'hidden sm:block'
                }`}
                id="left-editor-column"
              >
                {/* Catering Provider Details Card on Quote Form */}
                <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-2xs space-y-3" id="quote-business-provider-card">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold tracking-wider text-slate-900 uppercase">
                        Catering Provider & Business Details
                      </span>
                      <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-xs font-semibold">
                        Active Defaults
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsBusinessModalOpen(true)}
                      className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1.5 transition-colors cursor-pointer w-fit"
                      id="edit-quote-business-btn"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Edit Business Details & Bank Info</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <p className="font-bold text-slate-950 text-base font-display tracking-tight">
                        {activeQuote.businessDetails.name || DEFAULT_BUSINESS.name}
                      </p>
                      <p className="text-slate-600 font-mono text-xs">
                        <span className="font-semibold text-slate-800 font-sans">Phone:</span> {activeQuote.businessDetails.phone || 'N/A'} • <span className="font-semibold text-slate-800 font-sans">Email:</span> {activeQuote.businessDetails.email || 'N/A'}
                        {activeQuote.businessDetails.abn && (
                          <span> • <span className="font-semibold text-slate-800 font-sans">ABN:</span> {activeQuote.businessDetails.abn}</span>
                        )}
                      </p>
                      <p className="text-slate-500 text-xs">
                        <span className="font-semibold text-slate-800">Address:</span> {activeQuote.businessDetails.address || 'N/A'}
                      </p>
                      {activeQuote.businessDetails.website && (
                        <p className="text-slate-500 font-mono text-xs">
                          <span className="font-semibold text-slate-800 font-sans">Web:</span> {activeQuote.businessDetails.website}
                        </p>
                      )}
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5 font-mono text-xs text-slate-700">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 font-sans font-semibold">GST Rate:</span>
                        <span className="font-bold text-slate-900">{activeQuote.businessDetails.taxRate}% GST</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 font-sans font-semibold">Account:</span>
                        <span className="font-bold text-slate-900 truncate max-w-[180px] text-right" title={activeQuote.businessDetails.accountName || ''}>
                          {activeQuote.businessDetails.accountName || 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 font-sans font-semibold">BSB / Acc:</span>
                        <span className="font-bold text-slate-900">{activeQuote.businessDetails.bsb || 'N/A'} / {activeQuote.businessDetails.accountNumber || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Client detail form */}
                <CustomerDetailsForm
                  details={activeQuote.customerDetails}
                  onChange={handleCustomerDetailsChange}
                  status={activeQuote.status}
                />

                {/* Items editable table */}
                <QuoteItemsTable
                  items={activeQuote.items}
                  onChange={handleItemsChange}
                  guestCount={activeQuote.customerDetails.guestCount}
                  taxRate={activeQuote.businessDetails.taxRate}
                  catalogItems={catalogItems}
                  onOpenCatalogManager={() => setIsCatalogModalOpen(true)}
                />
              </div>

              {/* RIGHT COLUMN: Interactive Live Quote sheet visual preview */}
              <div
                className={`flex-1 bg-slate-200 overflow-y-auto p-4 md:p-8 ${
                  mobileTab === 'preview' ? 'block' : 'hidden sm:block'
                }`}
                id="right-preview-column"
              >
                {/* Live Invoice Container */}
                <div className="max-w-[800px] mx-auto bg-white shadow-md border border-slate-200/60 rounded-xs" id="invoice-preview-card">
                  <QuotePDFView
                    quote={activeQuote}
                    onEditBusiness={() => setIsBusinessModalOpen(true)}
                    onUpdateInvoiceDate={handleInvoiceDateChange}
                  />
                </div>
              </div>

            </div>

          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center bg-slate-50" id="null-quote-state">
            <AlertCircle className="w-12 h-12 text-slate-300 stroke-1 mb-2" />
            <p className="text-sm font-semibold">No active quote selected</p>
            <p className="text-xs text-slate-400 mt-1">Please create a new quote or choose one from the sidebar.</p>
          </div>
        )}

      </div>

      {/* Global Slide-Up Settings Modal */}
      <BusinessDetailsModal
        isOpen={isBusinessModalOpen}
        onClose={() => setIsBusinessModalOpen(false)}
        details={businessSettings}
        onSave={handleSaveBusinessSettings}
      />

      {/* Global Slide-Up Catalog Manager Modal */}
      <CatalogManagerModal
        isOpen={isCatalogModalOpen}
        onClose={() => setIsCatalogModalOpen(false)}
        catalogItems={catalogItems}
        onSave={handleSaveCatalogItems}
      />

      {/* Server SQLite Backups Modal */}
      <ServerBackupsModal
        isOpen={isServerBackupsOpen}
        onClose={() => setIsServerBackupsOpen(false)}
        onNotify={addToast}
      />
    </div>
  );
}
