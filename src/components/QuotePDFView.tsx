/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Settings } from 'lucide-react';
import { Quote, DEFAULT_BUSINESS } from '../types';

interface QuotePDFViewProps {
  quote: Quote;
  className?: string;
  onEditBusiness?: () => void;
  onUpdateInvoiceDate?: (date: string) => void;
}

export default function QuotePDFView({ quote, className = "", onEditBusiness, onUpdateInvoiceDate }: QuotePDFViewProps) {
  const { businessDetails, customerDetails, items } = quote;

  // Sort items so service fee items appear as the first line item(s)
  const sortedItems = [...items].sort((a, b) => {
    const aIsService = a.category === 'service';
    const bIsService = b.category === 'service';
    if (aIsService && !bIsService) return -1;
    if (!aIsService && bIsService) return 1;
    return 0;
  });

  // Calculation helpers
  const taxableSubtotal = items
    .filter(item => item.isTaxable)
    .reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);

  const nonTaxableSubtotal = items
    .filter(item => !item.isTaxable)
    .reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);

  const subtotal = taxableSubtotal + nonTaxableSubtotal;
  
  // Tax is calculated on taxable items
  const tax = taxableSubtotal * (businessDetails.taxRate / 100);
  
  const total = subtotal + tax;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'Not scheduled';
    try {
      const options: Intl.DateTimeFormatOptions = { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      };
      return new Date(dateStr).toLocaleDateString('en-US', options);
    } catch (e) {
      return dateStr;
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  return (
    <div 
      className={`bg-white text-slate-800 p-8 md:p-12 shadow-sm border border-slate-100 rounded-sm font-sans mx-auto printable-area ${className}`}
      style={{ minHeight: '297mm' }} // Standard A4 ratio feel
      id="quote-pdf-sheet"
    >
      {/* Invoice Header */}
      <div className="border-b border-slate-400 pb-3 mb-6" id="invoice-header">
        {/* Logo & Business Info Row */}
        <div className="flex flex-row justify-between items-start gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-950 uppercase leading-snug">
                {businessDetails.name || DEFAULT_BUSINESS.name}
              </h1>
              {onEditBusiness && (
                <button
                  type="button"
                  onClick={onEditBusiness}
                  className="no-print text-slate-400 hover:text-orange-600 p-1 rounded-sm hover:bg-orange-50 transition-colors cursor-pointer"
                  title="Edit Business Details & Defaults"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {businessDetails.address && (
              <p className="text-sm text-slate-900 font-bold font-sans whitespace-pre-line leading-snug max-w-sm">
                {businessDetails.address}
              </p>
            )}
            <div className="text-sm text-slate-900 font-bold font-sans flex flex-col sm:flex-row sm:space-x-3 leading-snug">
              {businessDetails.phone && <span><strong className="text-slate-950">P:</strong> {businessDetails.phone}</span>}
              {businessDetails.email && <span><strong className="text-slate-950">E:</strong> {businessDetails.email}</span>}
            </div>
            {businessDetails.website && (
              <p className="text-sm text-slate-900 font-mono font-bold tracking-wide leading-snug">
                {businessDetails.website}
              </p>
            )}
            {quote.status === 'invoice' && businessDetails.abn ? (
              <p className="text-sm text-slate-900 font-mono font-bold tracking-wide leading-snug">
                <span className="font-sans font-bold text-slate-950">ABN:</span> {businessDetails.abn}
              </p>
            ) : null}
          </div>

          {/* Top Right: Logo, Catering Quote Box, and ABN */}
          <div className="shrink-0 flex flex-col items-end text-right">
            {businessDetails.logoUrl ? (
              <div className="max-w-[220px] flex items-start justify-end">
                <img 
                  src={businessDetails.logoUrl} 
                  alt={businessDetails.name || "Business Logo"} 
                  className="max-h-24 w-auto object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : null}

            {quote.status === 'invoice' ? (
              <div className="mt-1 flex flex-col items-end space-y-1">
                {/* Words TAX INVOICE above the invoice box */}
                <div className="text-base font-bold text-slate-950 uppercase tracking-widest leading-none pt-0.5 font-sans">
                  TAX INVOICE
                </div>

                {/* Under words TAX INVOICE, option to put a date in, saying INVOICE date */}
                <div className="flex items-center justify-end gap-1.5 text-xs text-slate-900 font-mono">
                  <span className="font-sans font-bold text-slate-950 uppercase tracking-wider text-[11px]">
                    INVOICE date:
                  </span>
                  {onUpdateInvoiceDate ? (
                    <input
                      type="date"
                      value={customerDetails.invoiceDate || quote.invoiceDate || quote.createdAt || ''}
                      onChange={(e) => onUpdateInvoiceDate(e.target.value)}
                      className="text-xs font-mono font-bold text-slate-950 bg-slate-50 border border-slate-300 rounded-xs px-1.5 py-0.5 focus:outline-hidden focus:ring-1 focus:ring-orange-500 cursor-pointer"
                      title="Set Invoice Date"
                      id="invoice-date-pdf-picker"
                    />
                  ) : (
                    <span className="font-bold">
                      {formatDate(customerDetails.invoiceDate || quote.invoiceDate || quote.createdAt)}
                    </span>
                  )}
                </div>

                {/* Invoice Box with Invoice Number */}
                <div>
                  <div className="bg-slate-50 border border-slate-400 px-3.5 py-1.5 rounded-sm inline-flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-950 uppercase tracking-widest whitespace-nowrap">
                      INVOICE
                    </span>
                    <span className="text-sm font-mono font-bold text-slate-950 tracking-tight whitespace-nowrap">
                      {quote.quoteNumber}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* Catering Quote Box */
              <div className="mt-1">
                <div className="bg-slate-50 border border-slate-400 px-3.5 py-1.5 rounded-sm inline-flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-950 uppercase tracking-widest whitespace-nowrap">
                    CATERING QUOTE
                  </span>
                  <span className="text-sm font-mono font-bold text-slate-950 tracking-tight whitespace-nowrap">
                    {quote.quoteNumber}
                  </span>
                </div>
              </div>
            )}

            {/* ABN directly under the catering quote field on quote page */}
            {quote.status !== 'invoice' && businessDetails.abn ? (
              <p className="mt-1 text-xs text-slate-900 font-mono font-bold tracking-tight">
                <span className="font-sans font-bold text-slate-950">ABN:</span> {businessDetails.abn}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Bill To & Event Details Split Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8 pb-8 border-b border-slate-400" id="billing-and-event-details">
        {/* Client Details */}
        <div className="space-y-2 flex flex-col justify-between">
          <div className="space-y-2">
            <h3 className="text-sm font-bold tracking-widest text-slate-950 uppercase">
              Client Details
            </h3>
            <div className="text-base space-y-1">
              <p className="font-bold text-slate-950 text-base">
                {customerDetails.name || "Unnamed Client"}
              </p>
              {customerDetails.address && (
                <p className="text-slate-900 font-bold text-sm">
                  {customerDetails.address}
                </p>
              )}
              {customerDetails.email && (
                <p className="text-slate-900 font-bold flex items-center font-mono text-sm">
                  {customerDetails.email}
                </p>
              )}
              {customerDetails.phone && (
                <p className="text-slate-900 font-bold font-mono text-sm">
                  {customerDetails.phone}
                </p>
              )}
            </div>
          </div>

          {/* Quote Date Section at the bottom of Client Details - Only for quote, removed on invoice page */}
          {quote.status !== 'invoice' && (
            <div className="text-sm font-mono text-slate-950 pt-2 border-t border-slate-400 mt-3">
              <span className="font-sans font-bold text-slate-900 text-xs uppercase tracking-wider mr-1.5">Quote Date:</span>
              <span className="font-bold">{formatDate(customerDetails.quoteDate || quote.quoteDate || quote.createdAt)}</span>
            </div>
          )}
        </div>

        {/* Event Details */}
        <div className="space-y-2 md:border-l md:border-slate-400 md:pl-8">
          <h3 className="text-sm font-bold tracking-widest text-slate-950 uppercase">
            BBQ Event Specifications
          </h3>
          <div className="grid grid-cols-2 gap-4 text-sm font-mono">
            <div>
              <span className="text-slate-900 block font-sans font-bold">Event Date:</span>
              <span className="text-slate-950 font-bold">{formatDate(customerDetails.eventDate)}</span>
            </div>
            <div>
              <span className="text-slate-900 block font-sans font-bold">Time:</span>
              <span className="text-slate-950 font-bold">{customerDetails.eventTime || 'TBD'}</span>
            </div>
            <div>
              <span className="text-slate-900 block font-sans font-bold">Guest Count:</span>
              <span className="text-slate-950 font-bold text-base bg-slate-100 px-2 py-0.5 rounded border border-slate-400 inline-block mt-0.5">
                {customerDetails.guestCount || 0} Guests
              </span>
            </div>
            <div>
              <span className="text-slate-900 block font-sans font-bold">Venue:</span>
              <span className="text-slate-950 font-bold text-sm">{customerDetails.location || 'TBD'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quote Items Listing */}
      <div className="min-h-[250px]" id="quote-items-listing">
        {sortedItems.length === 0 ? (
          <div className="text-center py-12 text-slate-500 border border-dashed border-slate-400 rounded-sm" id="empty-items-state">
            <p className="text-sm">No catering items have been added to this quote yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-400 rounded-sm">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-400 text-xs font-bold text-slate-900 uppercase tracking-wider">
                  <th className="py-2.5 px-3 font-bold">Description</th>
                  <th className="py-2.5 px-3 text-right font-bold w-20">Qty</th>
                  <th className="py-2.5 px-3 text-left font-bold w-20">Unit</th>
                  <th className="py-2.5 px-3 text-right font-bold w-28">Unit Price</th>
                  <th className="py-2.5 px-3 text-right font-bold w-28">GST ({businessDetails.taxRate}%)</th>
                  <th className="py-2.5 px-3 text-right font-bold w-32">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-400 font-mono text-sm text-slate-950 font-bold">
                {sortedItems.map((item) => {
                  const lineSubtotal = item.quantity * item.unitPrice;
                  const itemGst = item.isTaxable ? lineSubtotal * (businessDetails.taxRate / 100) : 0;
                  const lineTotal = lineSubtotal + itemGst;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors" id={`pdf-item-${item.id}`}>
                      <td className="py-3 px-3 font-sans font-bold text-slate-950">
                        {item.description}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-950">
                        {item.quantity}
                      </td>
                      <td className="py-3 px-3 text-left font-sans font-bold text-slate-950">
                        {item.unitName}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-950">
                        {formatCurrency(item.unitPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-950">
                        {item.isTaxable ? formatCurrency(itemGst) : '-'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-950">
                        {formatCurrency(lineTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Footer Breakdown & Notes */}
      <div className="mt-8 pt-6 border-t border-slate-400 break-inside-avoid" id="quote-footer">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Notes */}
          <div className="space-y-4">
            {customerDetails.notes && quote.status !== 'invoice' && (
              <div>
                <h4 className="text-sm font-bold tracking-wider text-slate-900 uppercase mb-1">
                  Event Specific Notes
                </h4>
                <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-sm leading-relaxed border border-slate-400 whitespace-pre-wrap">
                  {customerDetails.notes}
                </p>
              </div>
            )}
          </div>

          {/* Pricing Calculations */}
          <div className="space-y-2 md:text-right" id="price-calculations-summary">
            <div className="flex justify-between md:justify-end text-base space-x-12 font-bold">
              <span className="text-slate-900">Catering Subtotal:</span>
              <span className="font-mono text-slate-950 w-32 text-right">{formatCurrency(subtotal)}</span>
            </div>

            {taxableSubtotal > 0 && (
              <div className="flex justify-between md:justify-end text-base space-x-12 font-bold">
                <span className="text-slate-900">GST ({businessDetails.taxRate}%):</span>
                <span className="font-mono text-slate-950 w-32 text-right">{formatCurrency(tax)}</span>
              </div>
            )}

            <div className="border-t border-slate-500 pt-3 mt-3 flex justify-between md:justify-end items-center space-x-12">
              <span className="font-bold text-slate-950 text-lg">Total:</span>
              <span className="font-mono font-bold text-2xl text-orange-600 w-36 text-right">
                {formatCurrency(total)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Terms and Conditions / Notes Section */}
      {businessDetails.termsAndConditions && (
        <div className="mt-8 pt-6 border-t border-slate-300 break-inside-avoid" id="pdf-terms-section">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
            Terms & Conditions
          </h4>
          <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed font-sans">
            {businessDetails.termsAndConditions}
          </div>
        </div>
      )}

      {/* Business Payment Section (For Invoices) */}
      {quote.status === 'invoice' && (
        <div className="mt-8 pt-6 border-t border-slate-400 break-inside-avoid" id="pdf-business-payment">
          <div className="bg-slate-50 border border-slate-400 rounded-md p-4 text-sm text-slate-800 font-mono">
            <p className="font-sans text-slate-500 font-bold text-xs uppercase tracking-wide mb-2">Payment Information</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
              <div>
                <p><span className="font-sans font-bold text-slate-900">Account Name:</span> {businessDetails.accountName || "[ Business Account Name ]"}</p>
                <p><span className="font-sans font-bold text-slate-900">BSB:</span> {businessDetails.bsb || "[ XXX-XXX ]"}</p>
              </div>
              <div>
                <p><span className="font-sans font-bold text-slate-900">Account Number:</span> {businessDetails.accountNumber || "[ XXXXXXXX ]"}</p>
                <p><span className="font-sans font-bold text-slate-900">Payment Reference:</span> {quote.quoteNumber}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
