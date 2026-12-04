import fs from 'fs';
import path from 'path';
import { db, storagePaths } from './db';

export interface BackupEntry {
  filename: string;
  sizeBytes: number;
  createdAt: string;
  triggerType: string;
}

const SAFE_BACKUP_FILENAME_RE = /^bbq-quotes-[A-Za-z0-9_-]+\.db$/;

function getRetentionCount(): number {
  const parsed = Number(process.env.BACKUP_RETENTION_COUNT);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.min(100, Math.floor(parsed)) : 14;
}

function getBackupIntervalMs(): number {
  const minutes = Number(process.env.BACKUP_INTERVAL_MINUTES);
  const validMinutes = Number.isFinite(minutes) && minutes >= 5 ? minutes : 360; // Default every 6 hours
  return validMinutes * 60 * 1000;
}

export function resolveSafeBackupPath(filename: string): string {
  if (!SAFE_BACKUP_FILENAME_RE.test(filename)) {
    throw new Error('Invalid backup filename');
  }
  const baseDir = path.resolve(storagePaths.backupDir);
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Backup path outside confined directory');
  }
  return resolved;
}

let backupInProgress = false;

export async function createDatabaseBackup(
  triggerType: 'scheduled' | 'manual' | 'startup' | 'pre-restore' = 'manual'
): Promise<BackupEntry> {
  if (backupInProgress) {
    throw new Error('A database backup is already in progress');
  }

  backupInProgress = true;
  try {
    fs.mkdirSync(storagePaths.backupDir, { recursive: true });

    const now = new Date();
    const stamp = now
      .toISOString()
      .replace(/[:.]/g, '-')
      .replace('T', '_')
      .slice(0, 19);
    const filename = `bbq-quotes-${stamp}_${triggerType}.db`;
    const destPath = resolveSafeBackupPath(filename);

    // SQLite Online Backup API safely copies live WAL database without blocking concurrent reads/writes
    await db.backup(destPath);

    const stats = fs.statSync(destPath);
    const createdAt = now.toISOString();

    db.prepare(
      `INSERT INTO backup_logs (filename, trigger_type, size_bytes, created_at) VALUES (?, ?, ?, ?)`
    ).run(filename, triggerType, stats.size, createdAt);

    pruneOldBackups();

    return {
      filename,
      sizeBytes: stats.size,
      createdAt,
      triggerType,
    };
  } finally {
    backupInProgress = false;
  }
}

export function pruneOldBackups(): void {
  const maxKeep = getRetentionCount();
  try {
    const files = fs
      .readdirSync(storagePaths.backupDir)
      .filter((f) => SAFE_BACKUP_FILENAME_RE.test(f))
      .map((f) => {
        const full = resolveSafeBackupPath(f);
        const stat = fs.statSync(full);
        return { filename: f, fullPath: full, mtimeMs: stat.mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    if (files.length <= maxKeep) return;

    const toRemove = files.slice(maxKeep);
    for (const entry of toRemove) {
      try {
        fs.unlinkSync(entry.fullPath);
      } catch (err) {
        console.warn(`Failed to prune old backup ${entry.filename}:`, err);
      }
    }
  } catch (err) {
    console.warn('Backup pruning error:', err);
  }
}

export function listDatabaseBackups(): BackupEntry[] {
  try {
    fs.mkdirSync(storagePaths.backupDir, { recursive: true });
    const logs = db
      .prepare('SELECT filename, trigger_type, created_at FROM backup_logs ORDER BY id DESC LIMIT 100')
      .all() as { filename: string; trigger_type: string; created_at: string }[];

    const logMap = new Map(logs.map((l) => [l.filename, l]));

    return fs
      .readdirSync(storagePaths.backupDir)
      .filter((f) => SAFE_BACKUP_FILENAME_RE.test(f))
      .map((f) => {
        const full = resolveSafeBackupPath(f);
        const stat = fs.statSync(full);
        const meta = logMap.get(f);
        return {
          filename: f,
          sizeBytes: stat.size,
          createdAt: meta?.created_at || stat.mtime.toISOString(),
          triggerType: meta?.trigger_type || 'scheduled',
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    console.error('Failed to list backups:', err);
    return [];
  }
}

let schedulerTimer: NodeJS.Timeout | null = null;

export function startBackupScheduler(): void {
  const intervalMs = getBackupIntervalMs();

  // Check if a recent backup exists; if not, create an initial snapshot shortly after boot
  try {
    const existing = listDatabaseBackups();
    const latestTime = existing.length > 0 ? new Date(existing[0].createdAt).getTime() : 0;
    const isStale = !latestTime || Date.now() - latestTime >= intervalMs;

    if (isStale) {
      createDatabaseBackup('startup').catch((err) => {
        console.error('Startup SQLite backup failed:', err);
      });
    }
  } catch (err) {
    console.error('Failed checking startup backup status:', err);
  }

  if (schedulerTimer) {
    clearInterval(schedulerTimer);
  }

  schedulerTimer = setInterval(() => {
    createDatabaseBackup('scheduled').catch((err) => {
      console.error('Scheduled SQLite backup failed:', err);
    });
  }, intervalMs);

  // Allow Node process to exit cleanly on SIGTERM/SIGINT
  schedulerTimer.unref();
}

export function stopBackupScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
