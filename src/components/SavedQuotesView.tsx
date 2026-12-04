/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  Calendar, 
  Search, 
  Plus, 
  ExternalLink, 
  Copy, 
  Trash2, 
  Users, 
  MapPin, 
  DollarSign, 
  ArrowUpDown, 
  Filter,
  Layers,
  Clock,
  FileText,
  Receipt
} from 'lucide-react';
import { Quote } from '../types';

interface SavedQuotesViewProps {
  quotes: Quote[];
  activeQuoteId: string | null;
  onSelectQuote: (id: string) => void;
  onNewQuote: () => void;
  onDuplicateQuote: (quote: Quote) => void;
  onDeleteQuote: (id: string) => void;
}

export default function SavedQuotesView({
  quotes,
  activeQuoteId,
  onSelectQuote,
  onNewQuote,
  onDuplicateQuote,
  onDeleteQuote,
}: SavedQuotesViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Quote['status']>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc'); // asc = earliest event date first

  // Helper to calculate total for each quote
  const calculateQuoteTotal = (quote: Quote): number => {
    const taxable = quote.items
      .filter((i) => i.isTaxable)
      .reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const nonTaxable = quote.items
      .filter((i) => !i.isTaxable)
      .reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const tax = taxable * ((quote.businessDetails?.taxRate || 0) / 100);
    return taxable + nonTaxable + tax;
  };

  // Filter and Sort by Event Date
  const sortedAndFilteredQuotes = useMemo(() => {
    return quotes
      .filter((q) => {
        // Status filter
        if (statusFilter !== 'all' && q.status !== statusFilter) {
          return false;
        }

        // Search term
        if (!searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase();
        const num = (q.quoteNumber || '').toLowerCase();
        const name = (q.customerDetails?.name || '').toLowerCase();
        const loc = (q.customerDetails?.location || '').toLowerCase();
        const email = (q.customerDetails?.email || '').toLowerCase();
        const notes = (q.customerDetails?.notes || '').toLowerCase();
        const date = (q.customerDetails?.eventDate || '').toLowerCase();

        return (
          num.includes(term) ||
          name.includes(term) ||
          loc.includes(term) ||
          email.includes(term) ||
          notes.includes(term) ||
          date.includes(term)
        );
      })
      .sort((a, b) => {
        const dateA = a.customerDetails?.eventDate || '9999-99-99';
        const dateB = b.customerDetails?.eventDate || '9999-99-99';

        // Secondary sort by time if dates are identical
        if (dateA === dateB) {
          const timeA = a.customerDetails?.eventTime || '00:00';
          const timeB = b.customerDetails?.eventTime || '00:00';
          return sortOrder === 'asc' ? timeA.localeCompare(timeB) : timeB.localeCompare(timeA);
        }

        return sortOrder === 'asc' 
          ? dateA.localeCompare(dateB) 
          : dateB.localeCompare(dateA);
      });
  }, [quotes, statusFilter, searchTerm, sortOrder]);

  const formatEventDate = (dateStr: string) => {
    if (!dateStr) return { primary: 'Date not set', secondary: '' };
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
        const monthDay = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        return { primary: monthDay, secondary: weekday };
      }
      return { primary: dateStr, secondary: '' };
    } catch {
      return { primary: dateStr, secondary: '' };
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(val);
  };

  const getStatusBadge = (status: Quote['status']) => {
    switch (status) {
      case 'invoice':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
            <Receipt className="w-3 h-3" />
            Invoice
          </span>
        );
      case 'draft':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-300">
            <FileText className="w-3 h-3" />
            Draft
          </span>
        );
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 overflow-hidden font-sans select-none" id="saved-quotes-page">
      {/* Top Banner / Filter Controls */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 shrink-0 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 max-w-7xl mx-auto">
          <div>
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-md bg-orange-100 text-orange-600 flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <span>Saved Quotes by Event Date</span>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full border border-slate-200">
                    {quotes.length} total
                  </span>
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  All catering quotes and invoices organized chronologically by event schedule.
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
              className="px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-sm text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer"
              title="Toggle Event Date sorting order"
              id="sort-event-date-btn"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <span>
                {sortOrder === 'asc' ? 'Event Date: Earliest First' : 'Event Date: Latest First'}
              </span>
            </button>

            <button
              onClick={onNewQuote}
              className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-sm text-xs font-semibold flex items-center space-x-1.5 transition-colors shadow-xs cursor-pointer"
              id="saved-page-new-quote-btn"
            >
              <Plus className="w-4 h-4" />
              <span>New Catering Quote</span>
            </button>
          </div>
        </div>

        {/* Filter and Search Bar Row */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 max-w-7xl mx-auto">
          {/* Search Input */}
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by customer, quote #, location..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-sm text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-orange-500 focus:bg-white transition-all font-sans"
              id="saved-quotes-search-input"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            )}
          </div>

          {/* Status Filter Chips */}
          <div className="flex items-center space-x-1 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0" id="status-filters-group">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3" />
              Status:
            </span>
            {(['all', 'draft', 'invoice'] as const).map((status) => {
              const count = status === 'all' 
                ? quotes.length 
                : quotes.filter(q => q.status === status).length;
              const isActive = statusFilter === status;

              return (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-full border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-slate-900 border-slate-900 text-white shadow-2xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                  id={`filter-status-${status}`}
                >
                  <span className="capitalize">{status}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Quotes List Container */}
      <div className="flex-1 overflow-y-auto p-6 max-w-7xl w-full mx-auto" id="saved-quotes-scroll-area">
        {sortedAndFilteredQuotes.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-md p-12 text-center max-w-lg mx-auto my-8 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-orange-50 text-orange-500 flex items-center justify-center mx-auto mb-3">
              <Calendar className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No quotes found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
              {searchTerm || statusFilter !== 'all' 
                ? 'No saved quotes match your active search or status filter.'
                : 'You have not created any catering quotes yet.'}
            </p>
            {(searchTerm || statusFilter !== 'all') ? (
              <button
                onClick={() => { setSearchTerm(''); setStatusFilter('all'); }}
                className="mt-4 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-sm text-xs font-semibold cursor-pointer"
              >
                Clear Filters
              </button>
            ) : (
              <button
                onClick={onNewQuote}
                className="mt-4 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-sm text-xs font-semibold cursor-pointer"
              >
                Create First Quote
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="quotes-grid-container">
            {sortedAndFilteredQuotes.map((quote) => {
              const { primary: eventDateFormatted, secondary: eventWeekday } = formatEventDate(quote.customerDetails?.eventDate || '');
              const totalAmount = calculateQuoteTotal(quote);
              const isActive = quote.id === activeQuoteId;

              return (
                <div
                  key={quote.id}
                  onClick={() => onSelectQuote(quote.id)}
                  className={`bg-white border rounded-md p-4 transition-all duration-150 cursor-pointer flex flex-col justify-between hover:shadow-md ${
                    isActive 
                      ? 'border-orange-500 ring-2 ring-orange-500/20 shadow-xs' 
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                  id={`quote-card-${quote.id}`}
                >
                  <div>
                    {/* Top Row: Event Date Badge & Status */}
                    <div className="flex items-start justify-between gap-2 mb-3 pb-3 border-b border-slate-100">
                      <div className="flex items-center space-x-2.5">
                        <div className="p-2 bg-orange-50 border border-orange-100 text-orange-700 rounded-sm flex flex-col items-center justify-center min-w-[54px] text-center">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                            {eventWeekday || 'DATE'}
                          </span>
                          <span className="text-xs font-black font-mono leading-tight">
                            {eventDateFormatted}
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span className="font-mono text-xs font-bold text-slate-800">
                              {quote.quoteNumber}
                            </span>
                            {quote.customerDetails?.eventTime && (
                              <span className="text-[10px] text-slate-400 font-mono flex items-center gap-0.5">
                                <Clock className="w-2.5 h-2.5" />
                                {quote.customerDetails.eventTime}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 block font-mono">
                            Created: {quote.createdAt}
                          </span>
                        </div>
                      </div>

                      <div>{getStatusBadge(quote.status)}</div>
                    </div>

                    {/* Customer & Event Details */}
                    <div className="space-y-1.5 mb-4">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {quote.customerDetails?.name || 'Unnamed Client / Event'}
                      </h3>

                      {quote.customerDetails?.location && (
                        <div className="flex items-center space-x-1.5 text-xs text-slate-600 truncate">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{quote.customerDetails.location}</span>
                        </div>
                      )}

                      <div className="flex items-center space-x-4 text-xs text-slate-500 pt-1 font-mono">
                        <div className="flex items-center space-x-1">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>{quote.customerDetails?.guestCount || 0} Guests</span>
                        </div>
                        <div>
                          <span>{quote.items?.length || 0} Items</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Row: Total Price & Quick Action Toolbar */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                        Estimated Total
                      </span>
                      <span className="text-base font-bold font-mono text-slate-900">
                        {formatCurrency(totalAmount)}
                      </span>
                    </div>

                    <div className="flex items-center space-x-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicateQuote(quote);
                        }}
                        className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-sm transition-colors cursor-pointer"
                        title="Duplicate this quote"
                        id={`btn-duplicate-quote-${quote.id}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      {quotes.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`Delete quote ${quote.quoteNumber}?`)) {
                              onDeleteQuote(quote.id);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-sm transition-colors cursor-pointer"
                          title="Delete quote"
                          id={`btn-delete-quote-${quote.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectQuote(quote.id);
                        }}
                        className="px-2.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-sm text-xs font-semibold flex items-center space-x-1 transition-colors cursor-pointer shadow-2xs ml-1"
                        id={`btn-open-quote-${quote.id}`}
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
