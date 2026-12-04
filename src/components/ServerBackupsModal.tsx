import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Database, Download, RefreshCw, ShieldCheck, HardDrive, Loader2 } from 'lucide-react';
import { api, ServerBackupEntry } from '../services/api';

interface ServerBackupsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify: (message: string, type?: 'success' | 'info' | 'error') => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function ServerBackupsModal({ isOpen, onClose, onNotify }: ServerBackupsModalProps) {
  const [backups, setBackups] = useState<ServerBackupEntry[]>([]);
  const [stats, setStats] = useState<{ quotesCount: number; catalogCount: number; dbSizeBytes: number } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRunningBackup, setIsRunningBackup] = useState(false);

  const loadBackups = async () => {
    setIsLoading(true);
    try {
      const res = await api.getServerBackups();
      setBackups(res.backups || []);
      setStats(res.stats || null);
    } catch (err) {
      console.error('Failed to load server backups:', err);
      onNotify('Failed to load server backup list', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadBackups();
    }
  }, [isOpen]);

  const handleRunBackup = async () => {
    setIsRunningBackup(true);
    try {
      const res = await api.runServerBackup();
      setBackups(res.backups || []);
      setStats(res.stats || null);
      onNotify(`Database snapshot ${res.backup.filename} created`, 'success');
    } catch (err) {
      console.error('Failed to create database snapshot:', err);
      onNotify('Failed to create server database snapshot', 'error');
    } finally {
      setIsRunningBackup(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          id="server-backups-modal-backdrop"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="bg-white border border-slate-200 rounded-lg shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]"
            id="server-backups-modal"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-orange-100 text-orange-700 rounded-md">
                  <Database className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Server SQLite Database & Backups</h2>
                  <p className="text-xs text-slate-500">
                    Persistent server-side SQLite storage with automated scheduled snapshots
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-sm transition-colors cursor-pointer"
                id="close-server-backups-modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Database Summary Bar */}
            <div className="px-6 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-sm">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  WAL Multi-User Mode
                </span>
                {stats && (
                  <>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                      DB Size: <strong className="text-slate-900">{formatBytes(stats.dbSizeBytes)}</strong>
                    </span>
                    <span>
                      Quotes: <strong className="text-slate-900">{stats.quotesCount}</strong>
                    </span>
                    <span>
                      Catalog: <strong className="text-slate-900">{stats.catalogCount}</strong>
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={handleRunBackup}
                disabled={isRunningBackup}
                className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                id="run-server-backup-btn"
              >
                {isRunningBackup ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{isRunningBackup ? 'Creating Snapshot...' : 'Create Snapshot Now'}</span>
              </button>
            </div>

            {/* Snapshots Table */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
              {isLoading ? (
                <div className="flex items-center justify-center py-12 text-slate-500 text-xs gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
                  <span>Loading server snapshots...</span>
                </div>
              ) : backups.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 border border-dashed border-slate-300 rounded-md bg-white">
                  No snapshots recorded yet. Click "Create Snapshot Now" to save a backup.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-md overflow-hidden bg-white">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-3 font-semibold">Snapshot File</th>
                        <th className="py-2.5 px-3 font-semibold">Trigger</th>
                        <th className="py-2.5 px-3 font-semibold">Size</th>
                        <th className="py-2.5 px-3 font-semibold">Created</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Download</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {backups.map((b) => (
                        <tr key={b.filename} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3 font-mono text-slate-800">{b.filename}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-xs text-[10px] font-semibold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                              {b.triggerType}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{formatBytes(b.sizeBytes)}</td>
                          <td className="py-2.5 px-3 text-slate-600">{formatDateTime(b.createdAt)}</td>
                          <td className="py-2.5 px-3 text-right">
                            <a
                              href={api.getServerBackupDownloadUrl(b.filename)}
                              download={b.filename}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-orange-700 hover:text-orange-800 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-xs transition-colors"
                            >
                              <Download className="w-3 h-3" />
                              <span>.db</span>
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
