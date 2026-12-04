/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Save, RotateCcw } from 'lucide-react';
import { BusinessDetails, DEFAULT_BUSINESS } from '../types';

interface BusinessDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  details: BusinessDetails;
  onSave: (updated: BusinessDetails) => void;
}

export default function BusinessDetailsModal({
  isOpen,
  onClose,
  details,
  onSave,
}: BusinessDetailsModalProps) {
  const [formData, setFormData] = useState<BusinessDetails>({ ...details });

  useEffect(() => {
    if (isOpen) {
      setFormData({ ...details });
    }
  }, [isOpen, details]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'taxRate' ? parseFloat(value) || 0 : value,
    }));
  };

  const handleReset = () => {
    if (window.confirm("Are you sure you want to reset business details to standard defaults?")) {
      setFormData({ ...DEFAULT_BUSINESS });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
    onClose();
  };

  const handleSaveClick = (e: React.MouseEvent) => {
    e.preventDefault();
    onSave(formData);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" id="business-modal-container">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
            id="business-modal-backdrop"
          />

          {/* Modal Content */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
            className="relative w-full max-w-lg bg-white rounded-lg shadow-xl border border-slate-200 overflow-hidden z-10 font-sans"
            id="business-modal-box"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50" id="business-modal-header">
              <div>
                <h3 className="text-sm font-semibold tracking-wide text-slate-900 uppercase">
                  Default Business Settings
                </h3>
                <p className="text-xs text-slate-400">
                  Configure default contact info, tax rates, and terms.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition-colors"
                id="close-business-modal-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4" id="business-details-form">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                  Business Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. TOMNET BBQ Catering"
                  className="w-full text-sm px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-shadow font-sans"
                  id="business-name-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                    Email Address
                  </label>
                  <input
                    type="text"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="e.g. admin@tomnet.org.au"
                    className="w-full text-sm px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-xs"
                    id="business-email-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="e.g. 07 4638 9080"
                    className="w-full text-sm px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-xs"
                    id="business-phone-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                    ABN (Australian Business Number)
                  </label>
                  <input
                    type="text"
                    name="abn"
                    value={formData.abn || ''}
                    onChange={handleChange}
                    placeholder="e.g. 69 729 459 369"
                    className="w-full text-sm px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-xs"
                    id="business-abn-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                    Website URL
                  </label>
                  <input
                    type="text"
                    name="website"
                    value={formData.website}
                    onChange={handleChange}
                    placeholder="e.g. www.tomnet.org.au"
                    className="w-full text-sm px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-xs"
                    id="business-website-input"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                  Catering Hub Address
                </label>
                <textarea
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  rows={2}
                  placeholder="e.g. 223 Hume Street, Toowoomba QLD 4350"
                  className="w-full text-sm px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  id="business-address-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                      GST Rate (%)
                    </label>
                  </div>
                  <input
                    type="number"
                    name="taxRate"
                    value={formData.taxRate}
                    onChange={handleChange}
                    step="0.01"
                    min="0"
                    max="100"
                    placeholder="e.g. 10"
                    className="w-full text-sm px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono"
                    id="business-taxrate-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                    Header Logo Image URL
                  </label>
                  <input
                    type="text"
                    name="logoUrl"
                    value={formData.logoUrl || ''}
                    onChange={handleChange}
                    placeholder="e.g. https://domain.com/logo.jpg"
                    className="w-full text-sm px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-xs"
                    id="business-logourl-input"
                  />
                </div>
              </div>

              {/* Payment / Banking Details Section */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Invoice Payment Information
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1 sm:col-span-1">
                    <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                      Account Name
                    </label>
                    <input
                      type="text"
                      name="accountName"
                      value={formData.accountName || ''}
                      onChange={handleChange}
                      placeholder="e.g. The Older Men's Network Inc."
                      className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-sans"
                      id="business-account-name-input"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-1">
                    <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                      BSB
                    </label>
                    <input
                      type="text"
                      name="bsb"
                      value={formData.bsb || ''}
                      onChange={handleChange}
                      placeholder="e.g. 064-786"
                      className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono"
                      id="business-bsb-input"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-1">
                    <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                      Account Number
                    </label>
                    <input
                      type="text"
                      name="accountNumber"
                      value={formData.accountNumber || ''}
                      onChange={handleChange}
                      placeholder="e.g. 12345678"
                      className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono"
                      id="business-account-number-input"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1 pt-1">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                  Quote Terms & Conditions / Payment Notes
                </label>
                <textarea
                  name="termsAndConditions"
                  value={formData.termsAndConditions || ''}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Custom terms, e.g. Valid for 14 days..."
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  id="business-terms-input"
                />
                <p className="text-[10px] text-slate-400">
                  These terms appear at the bottom of printed quotes. Write each bullet point on a new line.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100" id="business-modal-actions">
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center space-x-1.5 text-xs text-rose-500 hover:text-rose-700 font-medium px-2 py-1.5 rounded-sm hover:bg-rose-50 transition-colors cursor-pointer"
                  id="reset-business-defaults-btn"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>

                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 border border-slate-200 text-slate-600 rounded-sm text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                    id="cancel-business-settings-btn"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveClick}
                    className="flex items-center space-x-1.5 px-4 py-2 bg-orange-600 text-white rounded-sm text-xs font-semibold hover:bg-orange-700 transition-colors shadow-sm cursor-pointer"
                    id="save-business-settings-btn"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Settings</span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
