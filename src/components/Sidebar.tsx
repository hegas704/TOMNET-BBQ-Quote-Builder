/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Quote } from '../types';
import { 
  Plus, 
  Settings, 
  Download, 
  Upload,
  Calculator,
  FileText,
  Trash2,
  Calendar,
  Layers,
  Database
} from 'lucide-react';

interface SidebarProps {
  quotes?: Quote[];
  activeQuoteId?: string | null;
  currentTab?: 'builder' | 'saved';
  onSwitchTab?: (tab: 'builder' | 'saved') => void;
  onSelectQuote?: (id: string) => void;
  onNewQuote: () => void;
  onDeleteQuote?: (id: string) => void;
  onOpenBusinessSettings: () => void;
  onExportData: () => void;
  onImportData: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenServerBackups?: () => void;
}

export default function Sidebar({
  quotes = [],
  activeQuoteId,
  currentTab = 'builder',
  onSwitchTab,
  onSelectQuote,
  onNewQuote,
  onDeleteQuote,
  onOpenBusinessSettings,
  onExportData,
  onImportData,
  onOpenServerBackups,
}: SidebarProps) {
  const [onionPeople, setOnionPeople] = useState<number | ''>('');
  const [useOnion15, setUseOnion15] = useState<boolean>(false);
  const [onionDivisor, setOnionDivisor] = useState<number | ''>(32);
  const [sausagePeople, setSausagePeople] = useState<number | ''>('');
  const [useSausage15, setUseSausage15] = useState<boolean>(true);
  const [breadPeople, setBreadPeople] = useState<number | ''>('');
  const [useBread15, setUseBread15] = useState<boolean>(true);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onImportData(e);
  };

  const handleGlobalPeopleChange = (val: string) => {
    if (val === '') {
      setOnionPeople('');
      setSausagePeople('');
      setBreadPeople('');
    } else {
      const parsed = Math.max(0, parseInt(val) || 0);
      setOnionPeople(parsed);
      setSausagePeople(parsed);
      setBreadPeople(parsed);
    }
  };

  const onionNum = typeof onionPeople === 'number' ? onionPeople : 0;
  const sausageNum = typeof sausagePeople === 'number' ? sausagePeople : 0;
  const breadNum = typeof breadPeople === 'number' ? breadPeople : 0;
  const divisorNum = typeof onionDivisor === 'number' && onionDivisor > 0 ? onionDivisor : 32;

  // Onions
  const onionEffective = useOnion15 ? onionNum * 1.5 : onionNum;
  const onionAns = onionEffective > 0 ? (onionEffective / divisorNum).toFixed(2) : '0';

  // Sausages
  const sausageMultiplier = useSausage15 ? 1.5 : 1;
  const sausageTotalCount = sausageNum > 0 ? sausageNum * sausageMultiplier : 0;
  const sausageAns = sausageNum > 0 ? (sausageTotalCount / 24).toFixed(2) : '0';

  // Calculate sausages represented by the decimal point in sausage pack count
  const sausageParts = sausageAns.split('.');
  const hasSausageDecimal = sausageParts.length === 2 && parseInt(sausageParts[1]) > 0;
  const sausageDecimalVal = hasSausageDecimal ? parseFloat(`0.${sausageParts[1]}`) : 0;
  const decimalSausageCount = hasSausageDecimal ? Math.round(sausageDecimalVal * 24) : null;

  // Bread
  const breadMultiplier = useBread15 ? 1.5 : 1;
  const breadTotalCount = breadNum > 0 ? breadNum * breadMultiplier : 0;
  const breadAns = breadNum > 0 ? (breadTotalCount / 18).toFixed(2) : '0';

  // Calculate slices represented by the decimal point in bread loaf count
  const breadParts = breadAns.split('.');
  const hasBreadDecimal = breadParts.length === 2 && parseInt(breadParts[1]) > 0;
  const breadDecimalVal = hasBreadDecimal ? parseFloat(`0.${breadParts[1]}`) : 0;
  const decimalSliceCount = hasBreadDecimal ? Math.round(breadDecimalVal * 18) : null;

  return (
    <div className="w-80 border-r border-slate-200 bg-slate-50 h-full flex flex-col font-sans shrink-0 no-print" id="app-sidebar">
      {/* App Branding Header */}
      <div className="p-4 border-b border-slate-200 bg-white flex items-center justify-between" id="sidebar-branding">
        <div className="flex items-center space-x-2">
          <div className="w-7 h-7 bg-orange-600 rounded-xs flex items-center justify-center text-white font-bold text-sm">
            🔥
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 uppercase">
            BBQ Quote Studio
          </span>
        </div>
        <button
          onClick={onOpenBusinessSettings}
          className="p-1.5 hover:bg-slate-100 rounded-sm text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          title="Business Defaults & Settings"
          id="trigger-business-settings-btn"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Navigation & Call to Action */}
      <div className="p-3 bg-white border-b border-slate-200 space-y-2" id="sidebar-cta">
        <button
          onClick={onNewQuote}
          className="w-full flex items-center justify-center space-x-1.5 py-2 px-4 bg-orange-600 hover:bg-orange-700 text-white rounded-sm text-xs font-semibold transition-colors shadow-xs cursor-pointer"
          id="new-quote-sidebar-btn"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Catering Quote</span>
        </button>

        {onSwitchTab && (
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              onClick={() => onSwitchTab('builder')}
              className={`py-1.5 px-2 rounded-xs text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer border ${
                currentTab === 'builder'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
              id="sidebar-nav-builder-btn"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Editor</span>
            </button>
            <button
              onClick={() => onSwitchTab('saved')}
              className={`py-1.5 px-2 rounded-xs text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer border ${
                currentTab === 'saved'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
              id="sidebar-nav-saved-btn"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Quotes ({quotes.length})</span>
            </button>
          </div>
        )}
      </div>

      {/* BBQ Quantity Calculator */}
      <div className="p-4 bg-white border-b border-slate-200 space-y-3 overflow-y-auto flex-1" id="bbq-calculator-section">
        <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800 uppercase tracking-wider">
          <Calculator className="w-4 h-4 text-orange-600" />
          <span>BBQ Quantity Calculator</span>
        </div>

        <div className="space-y-2.5 text-xs">
          {/* Quick guest count input */}
          <div className="flex items-center justify-between bg-slate-50 border border-slate-200 p-2 rounded-sm">
            <span className="font-semibold text-slate-700 text-[11px]">No. of People (x):</span>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={onionPeople === sausagePeople && sausagePeople === breadPeople ? onionPeople : ''}
              onChange={(e) => handleGlobalPeopleChange(e.target.value)}
              className="w-20 px-2 py-1 bg-white border border-slate-300 rounded-xs font-mono font-bold text-slate-900 text-right text-xs focus:outline-hidden focus:border-orange-500"
              id="calc-global-people-input"
            />
          </div>

          {/* Onions calculation */}
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-sm space-y-1.5" id="calc-onions-card">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Onions</span>
              <span className="font-mono font-bold text-orange-600 text-sm">
                {onionAns} kgs
              </span>
            </div>
            <div className="space-y-1.5 text-[11px] text-slate-600">
              <div className="flex items-center justify-between font-mono">
                <span>No. of people:</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={onionPeople}
                  onChange={(e) => setOnionPeople(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-16 px-1.5 py-0.5 bg-white border border-slate-300 rounded-xs text-right font-bold focus:outline-hidden focus:border-orange-500"
                  id="calc-onions-people-input"
                />
              </div>
              <div className="flex items-center justify-between font-mono">
                <span>÷ Divisor:</span>
                <input
                  type="number"
                  min="1"
                  placeholder="32"
                  value={onionDivisor}
                  onChange={(e) => setOnionDivisor(e.target.value === '' ? '' : Math.max(0.1, parseFloat(e.target.value) || 0))}
                  className="w-16 px-1.5 py-0.5 bg-white border border-slate-300 rounded-xs text-right font-bold focus:outline-hidden focus:border-orange-500"
                  id="calc-onions-divisor-input"
                />
              </div>
              <div className="flex items-center justify-between pt-0.5 border-t border-slate-200/60">
                <label className="flex items-center gap-1.5 cursor-pointer select-none text-[11px] text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={useOnion15}
                    onChange={(e) => setUseOnion15(e.target.checked)}
                    className="w-3.5 h-3.5 rounded-xs accent-orange-600 cursor-pointer"
                    id="calc-onions-15-checkbox"
                  />
                  <span>Use 1.5× calculation</span>
                </label>
                <span className="text-[10px] font-mono font-semibold text-slate-500">{useOnion15 ? '1.5×' : '1.0×'}</span>
              </div>
            </div>
            <p className="text-[10px] text-slate-500 font-mono pt-0.5">
              {useOnion15 ? `(${onionNum || 'x'} × 1.5)` : (onionNum || 'x')} ÷ {onionDivisor !== '' ? onionDivisor : 32} = <strong className="text-slate-800">{onionAns} kgs</strong>
            </p>
          </div>

          {/* Sausages calculation */}
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-sm space-y-1.5" id="calc-sausages-card">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Sausages</span>
              <span className="font-mono font-bold text-orange-600 text-sm">
                {hasSausageDecimal ? `${sausageParts[0]} packs` : `${sausageAns} packs`}
              </span>
            </div>
            <div className="space-y-1.5 text-[11px] text-slate-600">
              <div className="flex items-center justify-between font-mono">
                <span>No. of people:</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={sausagePeople}
                  onChange={(e) => setSausagePeople(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-16 px-1.5 py-0.5 bg-white border border-slate-300 rounded-xs text-right font-bold focus:outline-hidden focus:border-orange-500"
                  id="calc-sausages-people-input"
                />
              </div>
              <div className="flex items-center justify-between pt-0.5 border-t border-slate-200/60">
                <label className="flex items-center gap-1.5 cursor-pointer select-none text-[11px] text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={useSausage15}
                    onChange={(e) => setUseSausage15(e.target.checked)}
                    className="w-3.5 h-3.5 rounded-xs accent-orange-600 cursor-pointer"
                    id="calc-sausages-15-checkbox"
                  />
                  <span>Use 1.5× calculation</span>
                </label>
                <span className="text-[10px] font-mono font-semibold text-slate-500">{useSausage15 ? '1.5×' : '1.0×'}</span>
              </div>
            </div>
            <p className="text-[10px] text-slate-500 font-mono pt-0.5">
              {useSausage15 ? `(${sausageNum || 'x'} × 1.5)` : (sausageNum || 'x')} ÷ 24 = <strong className="text-slate-800">{hasSausageDecimal ? `${sausageParts[0]} packs (${sausageAns})` : `${sausageAns} packs`}</strong>
            </p>
            {hasSausageDecimal && (
              <p className="text-[10px] text-slate-600 font-mono pt-1 border-t border-slate-200/60 mt-1">
                Decimal (.{sausageParts[1]}) × 24 = <strong className="text-orange-700 font-bold">plus {decimalSausageCount} sausages</strong>
              </p>
            )}
          </div>

          {/* Bread calculation */}
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-sm space-y-1.5" id="calc-bread-card">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Bread</span>
              <span className="font-mono font-bold text-orange-600 text-sm">
                {hasBreadDecimal ? `${breadParts[0]} loaves` : `${breadAns} loaves`}
              </span>
            </div>
            <div className="space-y-1.5 text-[11px] text-slate-600">
              <div className="flex items-center justify-between font-mono">
                <span>No. of people:</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={breadPeople}
                  onChange={(e) => setBreadPeople(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-16 px-1.5 py-0.5 bg-white border border-slate-300 rounded-xs text-right font-bold focus:outline-hidden focus:border-orange-500"
                  id="calc-bread-people-input"
                />
              </div>
              <div className="flex items-center justify-between pt-0.5 border-t border-slate-200/60">
                <label className="flex items-center gap-1.5 cursor-pointer select-none text-[11px] text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={useBread15}
                    onChange={(e) => setUseBread15(e.target.checked)}
                    className="w-3.5 h-3.5 rounded-xs accent-orange-600 cursor-pointer"
                    id="calc-bread-15-checkbox"
                  />
                  <span>Use 1.5× calculation</span>
                </label>
                <span className="text-[10px] font-mono font-semibold text-slate-500">{useBread15 ? '1.5×' : '1.0×'}</span>
              </div>
            </div>
            <p className="text-[10px] text-slate-500 font-mono pt-0.5">
              {useBread15 ? `(${breadNum || 'x'} × 1.5)` : (breadNum || 'x')} ÷ 18 = <strong className="text-slate-800">{hasBreadDecimal ? `${breadParts[0]} loaves (${breadAns})` : `${breadAns} loaves`}</strong>
            </p>
            {hasBreadDecimal && (
              <p className="text-[10px] text-slate-600 font-mono pt-1 border-t border-slate-200/60 mt-1">
                Decimal (.{breadParts[1]}) × 18 = <strong className="text-orange-700 font-bold">plus {decimalSliceCount} slices</strong>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Backup Utilities Panel */}
      <div className="p-3 border-t border-slate-200 bg-white grid grid-cols-2 gap-2 text-center" id="backup-actions-panel">
        <button
          onClick={onExportData}
          className="flex items-center justify-center space-x-1 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xs text-[11px] font-semibold transition-colors cursor-pointer"
          title="Backup all quotes and settings to a JSON file"
          id="export-quotes-btn"
        >
          <Download className="w-3 h-3" />
          <span>Export Backup</span>
        </button>

        <label className="flex items-center justify-center space-x-1 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xs text-[11px] font-semibold transition-colors cursor-pointer select-none">
          <Upload className="w-3 h-3" />
          <span>Import Backup</span>
          <input
            type="file"
            accept=".json"
            onChange={handleFileChange}
            className="hidden"
            id="import-quotes-file-input"
          />
        </label>

        {onOpenServerBackups && (
          <button
            type="button"
            onClick={onOpenServerBackups}
            className="col-span-2 flex items-center justify-center space-x-1.5 py-1.5 border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 rounded-xs text-[11px] font-semibold transition-colors cursor-pointer"
            title="View automated server SQLite snapshots and create a manual backup"
            id="open-server-backups-btn"
          >
            <Database className="w-3 h-3 text-orange-600" />
            <span>Server SQLite Backups</span>
          </button>
        )}
      </div>
    </div>
  );
}
