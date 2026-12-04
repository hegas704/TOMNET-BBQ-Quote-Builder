/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Plus, Trash2, RotateCcw, Search, Sparkles } from 'lucide-react';
import { QuoteItem, PREDEFINED_BBQ_ITEMS } from '../types';

interface CatalogItem {
  id: string;
  description: string;
  unitPrice: number;
  isTaxable: boolean;
  category: 'meat' | 'bread' | 'sides' | 'drinks' | 'additional' | 'food' | 'beverage' | 'service' | 'rental' | 'other';
  recommendedRatio?: number;
  unitName: string;
}

interface CatalogManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogItems: CatalogItem[];
  onSave: (updated: CatalogItem[]) => void;
}

export default function CatalogManagerModal({
  isOpen,
  onClose,
  catalogItems,
  onSave,
}: CatalogManagerModalProps) {
  const [items, setItems] = useState<CatalogItem[]>(() => {
    return catalogItems.map((item, idx) => ({
      ...item,
      id: item.id || `cat-${idx}-${Math.random().toString(36).substr(2, 9)}`,
    }));
  });
  const [searchTerm, setSearchTerm] = useState('');

  // Form state for adding a new item
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState<number | ''>('');
  const [newUnit, setNewUnit] = useState('pcs');
  const [newCategory, setNewCategory] = useState<CatalogItem['category']>('meat');
  const [newRatio, setNewRatio] = useState<number | ''>('');
  const [newTaxable, setNewTaxable] = useState(true);

  // Sync state when modal is opened with new props
  React.useEffect(() => {
    if (isOpen) {
      setItems(catalogItems.map((item, idx) => ({
        ...item,
        id: item.id || `cat-${idx}-${Math.random().toString(36).substr(2, 9)}`,
      })));
    }
  }, [isOpen, catalogItems]);

  const handleItemChange = (itemId: string, field: keyof CatalogItem, value: any) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          let cleanVal = value;
          if (field === 'unitPrice') {
            cleanVal = parseFloat(value) || 0;
          } else if (field === 'recommendedRatio') {
            cleanVal = value === '' ? undefined : parseFloat(value) || 0;
          }
          return { ...item, [field]: cleanVal };
        }
        return item;
      })
    );
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDesc.trim()) return;

    const price = typeof newPrice === 'number' ? newPrice : 0;
    const ratio = typeof newRatio === 'number' ? newRatio : undefined;

    const newItem: CatalogItem = {
      id: `cat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      description: newDesc,
      unitPrice: price,
      isTaxable: newTaxable,
      category: newCategory,
      unitName: newUnit || 'pcs',
      recommendedRatio: ratio,
    };

    setItems((prev) => [...prev, newItem]);

    // Reset fields
    setNewDesc('');
    setNewPrice('');
    setNewUnit('pcs');
    setNewCategory('meat');
    setNewRatio('');
    setNewTaxable(true);
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleResetDefaults = () => {
    if (window.confirm("Are you sure you want to reset the catalog to original factory standard BBQ defaults?")) {
      const defaults = PREDEFINED_BBQ_ITEMS.map((item, idx) => ({
        id: `cat-default-${idx}`,
        description: item.description,
        unitPrice: item.unitPrice,
        isTaxable: item.isTaxable,
        category: item.category as CatalogItem['category'],
        recommendedRatio: item.recommendedRatio,
        unitName: item.unitName,
      }));
      setItems(defaults);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(items);
    onClose();
  };

  const filteredItems = items.filter((item) =>
    item.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" id="catalog-modal-container">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
            id="catalog-modal-backdrop"
          />

          {/* Modal Box */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
            className="relative w-full max-w-4xl h-[90vh] bg-white rounded-lg shadow-xl border border-slate-200 overflow-hidden z-10 font-sans flex flex-col"
            id="catalog-modal-box"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 shrink-0" id="catalog-modal-header">
              <div>
                <h3 className="text-sm font-semibold tracking-wide text-slate-900 uppercase flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-orange-600" />
                  Configure Catering Item Catalog
                </h3>
                <p className="text-xs text-slate-400">
                  Manage standard preset pricing, units, and guest recommendation formulas.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                id="close-catalog-modal-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Search */}
            <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-col sm:flex-row justify-between items-center gap-3 shrink-0">
              <div className="relative w-full sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search catalog items..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-100 border border-transparent rounded-sm text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-orange-500 transition-all font-sans"
                  id="catalog-search-input"
                />
              </div>
              <span className="text-xs text-slate-400 font-medium">
                Total Catalog Items: {items.length}
              </span>
            </div>

            {/* Body (Split layout or Scrollable table) */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6" id="catalog-modal-body">
              {/* Existing Items Editable Grid */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  Existing Catalog Items
                </h4>

                <div className="overflow-x-auto border border-slate-200 rounded-md bg-white">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100 font-bold text-slate-400 uppercase tracking-wider">
                        <th className="py-2 px-3">Description</th>
                        <th className="py-2 px-2 w-28">Category</th>
                        <th className="py-2 px-2 w-24">Unit Price</th>
                        <th className="py-2 px-2 w-20">Unit</th>
                        <th className="py-2 px-2 w-24" title="Formula multiplier: quantity = guests * ratio. Set 0 for flat fee.">
                          Rec. Ratio
                        </th>
                        <th className="py-2 px-2 w-12 text-center">GST</th>
                        <th className="py-2 px-3 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredItems.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            No catalog items found matching search filter.
                          </td>
                        </tr>
                      ) : (
                        filteredItems.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/40 group">
                            {/* Description */}
                            <td className="py-1.5 px-3">
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                                className="w-full bg-transparent border-b border-transparent hover:border-slate-200 focus:border-orange-500 py-0.5 px-1 focus:outline-hidden text-slate-800 font-medium"
                              />
                            </td>

                            {/* Category */}
                            <td className="py-1.5 px-2">
                              <select
                                value={item.category}
                                onChange={(e) => handleItemChange(item.id, 'category', e.target.value as CatalogItem['category'])}
                                className="w-full bg-transparent border border-slate-200 focus:border-orange-500 rounded-sm py-0.5 px-1 focus:outline-hidden"
                              >
                                <option value="meat">🥩 Meat</option>
                                <option value="bread">🍞 Bread</option>
                                <option value="sides">🥗 Sides</option>
                                <option value="drinks">🥤 Drinks</option>
                                <option value="additional">📋 Additional</option>
                              </select>
                            </td>

                            {/* Unit Price */}
                            <td className="py-1.5 px-2">
                              <div className="relative">
                                <span className="absolute left-1 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-[10px]">$</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={item.unitPrice}
                                  onChange={(e) => handleItemChange(item.id, 'unitPrice', e.target.value)}
                                  className="w-full pl-3.5 pr-1 py-0.5 border border-slate-200 focus:border-orange-500 rounded-sm font-mono text-[11px] focus:outline-hidden"
                                />
                              </div>
                            </td>

                            {/* Unit Name */}
                            <td className="py-1.5 px-2">
                              <input
                                type="text"
                                value={item.unitName}
                                onChange={(e) => handleItemChange(item.id, 'unitName', e.target.value)}
                                className="w-full px-1 py-0.5 border border-slate-200 focus:border-orange-500 rounded-sm text-[11px] focus:outline-hidden text-slate-600"
                              />
                            </td>

                            {/* Recommended Ratio */}
                            <td className="py-1.5 px-2">
                              <input
                                type="number"
                                step="any"
                                min="0"
                                placeholder="0"
                                value={item.recommendedRatio !== undefined ? item.recommendedRatio : ''}
                                onChange={(e) => handleItemChange(item.id, 'recommendedRatio', e.target.value)}
                                className="w-full px-1 py-0.5 border border-slate-200 focus:border-orange-500 rounded-sm font-mono text-[11px] focus:outline-hidden"
                                title="Set per-guest multiplier (e.g. 1.5 sausages per guest). Enter 0 for flat fee items."
                              />
                            </td>

                            {/* Taxable */}
                            <td className="py-1.5 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={item.isTaxable}
                                onChange={(e) => handleItemChange(item.id, 'isTaxable', e.target.checked)}
                                className="w-3.5 h-3.5 text-orange-600 border-slate-300 rounded-xs focus:ring-orange-500"
                              />
                            </td>

                            {/* Delete Button */}
                            <td className="py-1.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id)}
                                className="text-slate-400 hover:text-rose-500 p-1 rounded-sm hover:bg-rose-50 transition-colors"
                                title="Delete from catalog"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Add New Master Catalog Item Form */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                <h4 className="text-xs font-semibold text-slate-700 tracking-wide uppercase flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-orange-600" />
                  Add New Item to Catalog
                </h4>

                <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Description / Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Smoked Angus Brisket"
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded-sm bg-white focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-sans"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Category</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as CatalogItem['category'])}
                      className="w-full text-xs px-1 py-1.5 border border-slate-200 rounded-sm bg-white focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-sans"
                    >
                      <option value="meat">🥩 Meat</option>
                      <option value="bread">🍞 Bread</option>
                      <option value="sides">🥗 Sides</option>
                      <option value="drinks">🥤 Drinks</option>
                      <option value="additional">📋 Additional</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Unit Price ($)</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">$</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                        className="w-full text-xs pl-5 pr-2 py-1.5 border border-slate-200 rounded-sm bg-white focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-1.5 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Unit</label>
                    <input
                      type="text"
                      placeholder="pcs, kg"
                      value={newUnit}
                      onChange={(e) => setNewUnit(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded-sm bg-white focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-sans text-center"
                    />
                  </div>

                  <div className="sm:col-span-1.5 space-y-1" title="Formula multiplier per guest. Set empty/0 for flat fee.">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Guest Ratio</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="e.g. 0.2"
                      value={newRatio}
                      onChange={(e) => setNewRatio(e.target.value === '' ? '' : parseFloat(e.target.value))}
                      className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded-sm bg-white focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono"
                    />
                  </div>

                  <div className="sm:col-span-1 flex flex-col justify-end pb-2 items-center">
                    <label className="flex items-center space-x-1 text-[10px] text-slate-500 select-none cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newTaxable}
                        onChange={(e) => setNewTaxable(e.target.checked)}
                        className="w-3.5 h-3.5 text-orange-600 border-slate-300 rounded-xs focus:ring-orange-500"
                      />
                      <span>GST</span>
                    </label>
                  </div>
                </form>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center space-x-1 px-3 py-1.5 bg-orange-600 text-white hover:bg-orange-700 rounded-sm text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Master Catalog</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0" id="catalog-modal-footer">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="flex items-center space-x-1.5 px-3 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 rounded-sm text-xs font-semibold transition-colors cursor-pointer"
                id="reset-catalog-btn"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-sm text-xs font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
                  id="cancel-catalog-btn"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="flex items-center space-x-1.5 px-4 py-2 bg-orange-600 text-white rounded-sm text-xs font-semibold hover:bg-orange-700 transition-colors shadow-sm cursor-pointer"
                  id="save-catalog-btn"
                >
                  <X className="w-3.5 h-3.5 rotate-45" />
                  <span>Apply & Save Catalog</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
