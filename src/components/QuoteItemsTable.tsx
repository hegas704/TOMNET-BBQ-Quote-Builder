/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { QuoteItem } from '../types';
import { Plus, Trash2, HelpCircle, Sparkles, AlertCircle, Settings } from 'lucide-react';

interface QuoteItemsTableProps {
  items: QuoteItem[];
  onChange: (updatedItems: QuoteItem[]) => void;
  guestCount: number;
  taxRate?: number;
  catalogItems: any[];
  onOpenCatalogManager: () => void;
}

export default function QuoteItemsTable({ 
  items, 
  onChange, 
  guestCount,
  taxRate = 8.5,
  catalogItems,
  onOpenCatalogManager
}: QuoteItemsTableProps) {
  // Custom item temporary state
  const [customDescription, setCustomDescription] = useState('');
  const [customPrice, setCustomPrice] = useState<number | ''>('');
  const [customQuantity, setCustomQuantity] = useState<number>(1);
  const [customCategory, setCustomCategory] = useState<QuoteItem['category']>('meat');
  const [customUnit, setCustomUnit] = useState('pcs');
  const [customTaxable, setCustomTaxable] = useState(true);

  // Auto-scale guest count input state
  const [scaleGuestCount, setScaleGuestCount] = useState<number | ''>(guestCount > 0 ? guestCount : '');

  // Keep scaleGuestCount in sync when main guestCount prop changes
  React.useEffect(() => {
    if (guestCount > 0) {
      setScaleGuestCount(guestCount);
    }
  }, [guestCount]);

  // Quick add presets helper
  const addPresetItem = (preset: any) => {
    const targetGuests = typeof scaleGuestCount === 'number' && scaleGuestCount > 0 ? scaleGuestCount : guestCount;
    // Check if item already exists
    const existingIndex = items.findIndex(item => item.description === preset.description);
    
    if (existingIndex > -1) {
      // If exists, increment quantity by default ratio or 1
      const updated = [...items];
      const ratio = preset.recommendedRatio || 0;
      const increment = ratio > 0 && targetGuests > 0 ? Math.ceil(targetGuests * ratio) || 1 : 1;
      updated[existingIndex].quantity += increment;
      onChange(updated);
    } else {
      // If not, calculate default recommended quantity based on target guests
      const ratio = preset.recommendedRatio || 0;
      const initialQty = ratio > 0 && targetGuests > 0 
        ? Math.ceil(targetGuests * ratio) 
        : 1; // 1 flat fee by default

      const newItem: QuoteItem = {
        id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        description: preset.description,
        quantity: initialQty,
        unitPrice: preset.unitPrice,
        isTaxable: preset.isTaxable,
        category: preset.category,
        recommendedRatio: preset.recommendedRatio,
        unitName: preset.unitName,
      };
      onChange([...items, newItem]);
    }
  };

  const addCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDescription.trim()) return;

    const price = typeof customPrice === 'number' ? customPrice : 0;
    const newItem: QuoteItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      description: customDescription,
      quantity: customQuantity || 1,
      unitPrice: price,
      isTaxable: customTaxable,
      category: customCategory,
      unitName: customUnit || 'pcs',
    };

    onChange([...items, newItem]);
    
    // Reset states
    setCustomDescription('');
    setCustomPrice('');
    setCustomQuantity(1);
    setCustomUnit('pcs');
  };

  const handleItemChange = (itemId: string, field: keyof QuoteItem, value: any) => {
    const updated = items.map(item => {
      if (item.id === itemId) {
        let cleanVal = value;
        if (field === 'quantity') {
          cleanVal = parseFloat(value) || 0;
        } else if (field === 'unitPrice') {
          cleanVal = parseFloat(value) || 0;
        }
        return { ...item, [field]: cleanVal };
      }
      return item;
    });
    onChange(updated);
  };

  const removeItem = (itemId: string) => {
    onChange(items.filter(item => item.id !== itemId));
  };

  // Smart BBQ auto scale trigger
  const applyRecommendedQuantities = (overrideGuests?: number) => {
    const targetGuests = overrideGuests !== undefined 
      ? overrideGuests 
      : (typeof scaleGuestCount === 'number' && scaleGuestCount > 0 ? scaleGuestCount : guestCount);

    if (!targetGuests || targetGuests <= 0) {
      alert("Please enter a valid guest count to calculate recommended quantities.");
      return;
    }

    const updated = items.map(item => {
      // Find matching preset to get recommendedRatio
      const preset = catalogItems.find(p => p.description === item.description);
      const ratio = item.recommendedRatio !== undefined ? item.recommendedRatio : preset?.recommendedRatio;

      if (ratio !== undefined && ratio > 0) {
        // Quantities of onions or meat weight can be fractions, but let's keep food items rounded up nicely
        let calculatedQty = targetGuests * ratio;
        if (item.unitName === 'pcs' || item.unitName === 'sets' || item.unitName === 'cans') {
          calculatedQty = Math.ceil(calculatedQty);
        } else {
          // Weight/others: round to 1 decimal place (e.g. 7.5 kg)
          calculatedQty = Math.round(calculatedQty * 10) / 10;
        }
        return { ...item, quantity: calculatedQty };
      }
      return item;
    });
    onChange(updated);
  };

  const getPresetQuantityHint = (preset: any) => {
    const ratio = preset.recommendedRatio;
    const targetGuests = typeof scaleGuestCount === 'number' && scaleGuestCount > 0 ? scaleGuestCount : guestCount;
    if (!ratio || ratio === 0 || !targetGuests || targetGuests <= 0) return '';
    const calc = targetGuests * ratio;
    const rounded = preset.unitName === 'pcs' || preset.unitName === 'cans' ? Math.ceil(calc) : Math.round(calc * 10) / 10;
    return `${rounded} ${preset.unitName} rec.`;
  };

  return (
    <div className="space-y-6" id="quote-items-section">
      {/* BBQ Essentials / Preset Adder */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-5" id="presets-adder-container">
        <div className="flex flex-col xl:flex-row justify-between xl:items-center gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold tracking-wide text-slate-800 uppercase flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-orange-600" />
              BBQ Essentials Quick-Add
            </h3>
            <p className="text-xs text-slate-500">
              Select standard BBQ items. We will calculate quantities based on your target guest count.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenCatalogManager}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-sm text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
              id="manage-catalog-btn"
            >
              <Settings className="w-3.5 h-3.5 text-slate-500 hover:rotate-45 transition-transform duration-200" />
              <span>Edit Preset Items</span>
            </button>

            {/* Interactive Auto-Scale Input Controls */}
            <div className="flex flex-wrap items-center bg-orange-50/80 border border-orange-200/90 rounded-sm p-1 gap-1.5 shadow-2xs" id="auto-scale-controls">
              <div className="flex items-center gap-1 pl-1">
                <Sparkles className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                <span className="text-xs font-semibold text-orange-950 whitespace-nowrap">Auto-Scale For:</span>
                <input
                  type="number"
                  min="1"
                  value={scaleGuestCount}
                  onChange={(e) => {
                    const val = e.target.value;
                    setScaleGuestCount(val === '' ? '' : Math.max(1, parseInt(val) || 0));
                  }}
                  placeholder="Guests"
                  className="w-16 h-7 text-xs font-mono font-bold text-center bg-white border border-orange-300 rounded-xs focus:outline-none focus:ring-1 focus:ring-orange-500 text-slate-800 shadow-2xs"
                  id="scale-guest-count-input"
                />
                <span className="text-xs font-medium text-orange-900 pr-1">guests</span>
              </div>

              {/* Quick Guest Count Chips */}
              <div className="hidden sm:flex items-center gap-1 border-l border-orange-200/80 pl-1.5 pr-1">
                {[25, 50, 100, 150].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setScaleGuestCount(num);
                      if (items.length > 0) {
                        applyRecommendedQuantities(num);
                      }
                    }}
                    className={`px-1.5 py-0.5 text-[10px] font-mono rounded-xs font-medium cursor-pointer transition-colors ${
                      scaleGuestCount === num
                        ? 'bg-orange-600 text-white font-bold'
                        : 'bg-white text-orange-900 hover:bg-orange-100 border border-orange-200'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>

              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => applyRecommendedQuantities()}
                  className="px-2.5 py-1 bg-orange-600 hover:bg-orange-700 text-white rounded-xs text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-2xs flex items-center gap-1"
                  id="auto-scale-quantities-btn"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Apply Scale</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Categories of Presets: Meat, Bread, Sides, Drinks, Additional */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3" id="presets-category-grid">
          {[
            {
              id: 'meat',
              name: 'Meat',
              icon: '🥩',
              matches: (c: string, d: string) => c === 'meat' || (c === 'food' && (d.toLowerCase().includes('sausage') || d.toLowerCase().includes('burger') || d.toLowerCase().includes('pork') || d.toLowerCase().includes('beef') || d.toLowerCase().includes('meat') || d.toLowerCase().includes('steak') || d.toLowerCase().includes('chicken'))),
            },
            {
              id: 'bread',
              name: 'Bread',
              icon: '🍞',
              matches: (c: string, d: string) => c === 'bread' || (c === 'food' && (d.toLowerCase().includes('bun') || d.toLowerCase().includes('bread') || d.toLowerCase().includes('roll') || d.toLowerCase().includes('loaf'))),
            },
            {
              id: 'sides',
              name: 'Sides',
              icon: '🥗',
              matches: (c: string, d: string) => c === 'sides' || (c === 'food' && !d.toLowerCase().includes('sausage') && !d.toLowerCase().includes('burger') && !d.toLowerCase().includes('pork') && !d.toLowerCase().includes('bun') && !d.toLowerCase().includes('bread')),
            },
            {
              id: 'drinks',
              name: 'Drinks',
              icon: '🥤',
              matches: (c: string) => c === 'drinks' || c === 'beverage',
            },
            {
              id: 'additional',
              name: 'Additional',
              icon: '📋',
              matches: (c: string) => c === 'additional' || c === 'service' || c === 'rental' || c === 'other',
            },
          ].map((cat) => {
            const catPresets = catalogItems.filter(p => cat.matches(p.category, p.description));
            return (
              <div key={cat.id} className="space-y-2 bg-white border border-slate-200/80 p-3 rounded-sm shadow-2xs">
                <span className="text-[10px] font-bold tracking-wider text-slate-800 uppercase flex items-center gap-1.5 border-b border-slate-100 pb-1.5">
                  <span className="text-sm">{cat.icon}</span>
                  <span>{cat.name}</span>
                </span>
                <div className="flex flex-col gap-1.5 pt-0.5">
                  {catPresets.length === 0 ? (
                    <span className="text-[10px] text-slate-400 italic py-1">No items</span>
                  ) : (
                    catPresets.map((preset, idx) => {
                      const hint = getPresetQuantityHint(preset);
                      const isAlreadyAdded = items.some(item => item.description === preset.description);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => addPresetItem(preset)}
                          className={`text-left px-2.5 py-1.5 rounded-sm border text-xs transition-all duration-150 flex flex-col justify-between cursor-pointer ${
                            isAlreadyAdded
                              ? 'bg-orange-600 border-orange-600 text-white shadow-2xs'
                              : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200/80 text-slate-800 hover:border-orange-300'
                          }`}
                          title={`Price: $${preset.unitPrice.toFixed(2)}/${preset.unitName}`}
                        >
                          <span className="font-semibold text-[11px] leading-snug">{preset.description.split(" (")[0]}</span>
                          <span className={`text-[9px] font-mono mt-0.5 ${isAlreadyAdded ? 'text-orange-100 font-semibold' : 'text-slate-500'}`}>
                            {hint ? hint : `$${preset.unitPrice.toFixed(2)} / ${preset.unitName}`}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quote Items Grid/Table */}
      <div className="space-y-2" id="items-table-area">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
          <h3 className="text-xs font-bold tracking-wider text-slate-900 uppercase">
            Current Line Items ({items.length})
          </h3>
          {items.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs bg-slate-50 border border-slate-200/80 px-2.5 py-1 rounded-sm shadow-2xs">
              <span className="text-slate-500 text-[11px] font-medium">Re-scale line items for:</span>
              <input
                type="number"
                min="1"
                value={scaleGuestCount}
                onChange={(e) => {
                  const val = e.target.value;
                  setScaleGuestCount(val === '' ? '' : Math.max(1, parseInt(val) || 0));
                }}
                className="w-14 h-6 text-xs font-mono font-bold text-center bg-white border border-slate-300 rounded-xs focus:ring-1 focus:ring-orange-500 text-slate-800"
              />
              <span className="text-slate-500 text-[11px]">guests</span>
              <button
                type="button"
                onClick={() => applyRecommendedQuantities()}
                className="ml-1 px-2 py-0.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xs text-[11px] font-medium cursor-pointer transition-colors flex items-center gap-1 shadow-2xs"
              >
                <Sparkles className="w-3 h-3" />
                <span>Scale</span>
              </button>
            </div>
          )}
        </div>

        {items.length === 0 ? (
          <div className="text-center py-10 bg-slate-50 border border-dashed border-slate-200 rounded-sm text-slate-400 text-xs" id="no-items-placeholder">
            No items have been added to this quote yet. Click BBQ presets above or fill the custom line item form below.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-md bg-white" id="quote-items-table-wrapper">
            <table className="w-full text-left border-collapse" id="active-items-table">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-900 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Description / Name</th>
                  <th className="py-2.5 px-2 w-28">Quantity</th>
                  <th className="py-2.5 px-2 w-28">Unit Name</th>
                  <th className="py-2.5 px-2 w-28">Unit Price</th>
                  <th className="py-2.5 px-2 w-16 text-center">GST</th>
                  <th className="py-2.5 px-2 w-28 text-right">Total</th>
                  <th className="py-2.5 px-3 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-base">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group" id={`table-row-${item.id}`}>
                    {/* Description */}
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                        className="w-full bg-transparent border-0 border-b border-transparent hover:border-slate-200 focus:border-orange-500 px-0.5 py-1 text-base focus:outline-hidden text-slate-900 font-bold"
                      />
                    </td>

                    {/* Quantity */}
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        value={item.quantity === 0 ? '' : item.quantity}
                        onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                        step="any"
                        min="0"
                        className="w-full px-1.5 py-1 border border-slate-100 hover:border-slate-200 focus:border-orange-500 rounded-sm text-base font-mono font-bold text-slate-900 focus:outline-hidden"
                      />
                    </td>

                    {/* Unit Name */}
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        value={item.unitName}
                        onChange={(e) => handleItemChange(item.id, 'unitName', e.target.value)}
                        placeholder="pcs, kg"
                        className="w-full px-1.5 py-1 border border-slate-100 hover:border-slate-200 focus:border-orange-500 rounded-sm text-base font-sans focus:outline-hidden text-slate-900 font-bold"
                      />
                    </td>

                    {/* Unit Price */}
                    <td className="py-2 px-2">
                      <div className="relative">
                        <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-slate-700 font-mono font-bold text-xs">$</span>
                        <input
                           type="number"
                          value={item.unitPrice === 0 ? '' : item.unitPrice}
                          onChange={(e) => handleItemChange(item.id, 'unitPrice', e.target.value)}
                          step="0.01"
                          min="0"
                          className="w-full pl-4 pr-1.5 py-1 border border-slate-100 hover:border-slate-200 focus:border-orange-500 rounded-sm text-base font-mono font-bold text-slate-900 focus:outline-hidden"
                        />
                      </div>
                    </td>

                    {/* Taxable Flag & Calculated GST */}
                    <td className="py-2 px-2 text-center">
                      <div className="flex flex-col items-center justify-center min-h-[36px]">
                        <input
                          type="checkbox"
                          checked={item.isTaxable}
                          onChange={(e) => handleItemChange(item.id, 'isTaxable', e.target.checked)}
                          className="w-4 h-4 text-orange-600 border-slate-300 rounded-xs focus:ring-orange-500 cursor-pointer"
                          title="Tick if GST applies"
                        />
                        {item.isTaxable && (
                          <span className="text-xs font-mono text-slate-900 font-bold mt-0.5" title={`GST calculated at ${taxRate}%`}>
                            ${((item.quantity * item.unitPrice) * (taxRate / 100)).toFixed(2)}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Row Total */}
                    <td className="py-2 px-2 font-mono text-right text-slate-950 font-bold text-base">
                      ${((item.quantity * item.unitPrice) + (item.isTaxable ? (item.quantity * item.unitPrice) * (taxRate / 100) : 0)).toFixed(2)}
                    </td>

                    {/* Delete */}
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="text-slate-400 hover:text-rose-500 p-1 rounded-sm hover:bg-rose-50 transition-colors opacity-100 sm:opacity-0 group-hover:opacity-100 cursor-pointer"
                        title="Delete line item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Custom Item Inline Form */}
      <form onSubmit={addCustomItem} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 shadow-xs" id="custom-item-form">
        <h4 className="text-sm font-bold text-slate-900 tracking-wide uppercase">
          Add Custom Line Item
        </h4>
        
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* Description */}
          <div className="sm:col-span-5 space-y-1">
            <input
              type="text"
              required
              placeholder="e.g. Premium Angus Beef Ribs (Smoked 8h)"
              value={customDescription}
              onChange={(e) => setCustomDescription(e.target.value)}
              className="w-full text-base px-3 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-sans"
              id="custom-item-desc"
            />
          </div>

          {/* Category */}
          <div className="sm:col-span-2 space-y-1">
            <select
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value as QuoteItem['category'])}
              className="w-full text-base px-2 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-sans"
              id="custom-item-category"
            >
              <option value="meat">🥩 Meat</option>
              <option value="bread">🍞 Bread</option>
              <option value="sides">🥗 Sides</option>
              <option value="drinks">🥤 Drinks</option>
              <option value="additional">📋 Additional</option>
            </select>
          </div>

          {/* Quantity */}
          <div className="sm:col-span-1.5 space-y-1">
            <input
              type="number"
              min="0.1"
              step="any"
              placeholder="Qty"
              value={customQuantity}
              onChange={(e) => setCustomQuantity(parseFloat(e.target.value) || 0)}
              className="w-full text-base px-2.5 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono"
              id="custom-item-qty"
            />
          </div>

          {/* Unit name */}
          <div className="sm:col-span-1.5 space-y-1">
            <input
              type="text"
              placeholder="unit (pcs)"
              value={customUnit}
              onChange={(e) => setCustomUnit(e.target.value)}
              className="w-full text-base px-2.5 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-sans text-center"
              id="custom-item-unit"
            />
          </div>

          {/* Unit Price */}
          <div className="sm:col-span-2 space-y-1">
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-700 font-mono text-sm">$</span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={customPrice}
                onChange={(e) => setCustomPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full text-base pl-6 pr-2.5 py-2 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono"
                id="custom-item-price"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center space-x-2 text-sm font-semibold text-slate-700 select-none cursor-pointer">
            <input
              type="checkbox"
              checked={customTaxable}
              onChange={(e) => setCustomTaxable(e.target.checked)}
              className="w-4 h-4 text-orange-600 border-slate-300 rounded-xs focus:ring-orange-500"
              id="custom-item-taxable"
            />
            <span>Apply GST to this item</span>
          </label>

          <button
            type="submit"
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-orange-600 text-white hover:bg-orange-700 rounded-sm text-sm font-semibold transition-colors shadow-2xs cursor-pointer"
            id="add-custom-item-btn"
          >
            <Plus className="w-4 h-4" />
            <span>Add Row</span>
          </button>
        </div>
      </form>
    </div>
  );
}
