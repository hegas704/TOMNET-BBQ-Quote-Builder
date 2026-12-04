import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  closeDatabaseGracefully,
  deleteQuote,
  exportJsonBackup,
  getCatalog,
  getDatabaseStats,
  getQuoteById,
  getQuotes,
  getSettings,
  restoreJsonBackup,
  saveQuote,
  updateCatalog,
  updateSettings,
} from './server/db';
import {
  createDatabaseBackup,
  listDatabaseBackups,
  resolveSafeBackupPath,
  startBackupScheduler,
  stopBackupScheduler,
} from './server/backup';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // JSON request body parser with generous limit for backup restores
  app.use(express.json({ limit: '10mb' }));

  // Explicitly block any direct web requests targeting database/storage paths or SQLite extensions
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (
      !req.path.startsWith('/api/') &&
      (/^\/(storage|data|backups|server)(\/|$)/i.test(req.path) ||
        /\.(db|db-wal|db-shm|sqlite|sqlite3)$/i.test(req.path))
    ) {
      res.status(404).send('Not Found');
      return;
    }
    next();
  });

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    try {
      const stats = getDatabaseStats();
      res.json({
        status: 'ok',
        database: 'sqlite',
        stats,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Health check failed:', err);
      res.status(500).json({ status: 'error', error: 'Database unavailable' });
    }
  });

  // --- Business Settings ---
  app.get('/api/settings', (_req: Request, res: Response) => {
    try {
      res.json(getSettings());
    } catch (err) {
      console.error('GET /api/settings error:', err);
      res.status(500).json({ error: 'Failed to load business settings' });
    }
  });

  app.put('/api/settings', (req: Request, res: Response) => {
    try {
      const updated = updateSettings(req.body);
      res.json(updated);
    } catch (err: any) {
      console.error('PUT /api/settings error:', err);
      res.status(400).json({ error: err?.message || 'Invalid business settings' });
    }
  });

  // --- Catalog Items ---
  app.get('/api/catalog', (_req: Request, res: Response) => {
    try {
      res.json(getCatalog());
    } catch (err) {
      console.error('GET /api/catalog error:', err);
      res.status(500).json({ error: 'Failed to load catalog items' });
    }
  });

  app.put('/api/catalog', (req: Request, res: Response) => {
    try {
      const updated = updateCatalog(req.body);
      res.json(updated);
    } catch (err: any) {
      console.error('PUT /api/catalog error:', err);
      res.status(400).json({ error: err?.message || 'Invalid catalog items' });
    }
  });

  // --- Quotes & Invoices ---
  app.get('/api/quotes', (_req: Request, res: Response) => {
    try {
      res.json(getQuotes());
    } catch (err) {
      console.error('GET /api/quotes error:', err);
      res.status(500).json({ error: 'Failed to load quotes' });
    }
  });

  app.get('/api/quotes/:id', (req: Request, res: Response) => {
    try {
      const quote = getQuoteById(req.params.id);
      if (!quote) {
        res.status(404).json({ error: 'Quote not found' });
        return;
      }
      res.json(quote);
    } catch (err) {
      console.error('GET /api/quotes/:id error:', err);
      res.status(500).json({ error: 'Failed to load quote' });
    }
  });

  app.post('/api/quotes', (req: Request, res: Response) => {
    try {
      const saved = saveQuote(req.body);
      res.status(201).json(saved);
    } catch (err: any) {
      console.error('POST /api/quotes error:', err);
      res.status(400).json({ error: err?.message || 'Failed to save quote' });
    }
  });

  app.put('/api/quotes/:id', (req: Request, res: Response) => {
    try {
      const payload = req.body && typeof req.body === 'object'
        ? { ...req.body, id: req.params.id }
        : null;
      const saved = saveQuote(payload);
      res.json(saved);
    } catch (err: any) {
      console.error('PUT /api/quotes/:id error:', err);
      res.status(400).json({ error: err?.message || 'Failed to update quote' });
    }
  });

  app.delete('/api/quotes/:id', (req: Request, res: Response) => {
    try {
      const deleted = deleteQuote(req.params.id);
      res.json({ deleted });
    } catch (err) {
      console.error('DELETE /api/quotes/:id error:', err);
      res.status(500).json({ error: 'Failed to delete quote' });
    }
  });

  // --- JSON Export / Restore & SQLite Binary Backups ---
  app.get('/api/backup', (_req: Request, res: Response) => {
    try {
      res.json(exportJsonBackup());
    } catch (err) {
      console.error('GET /api/backup error:', err);
      res.status(500).json({ error: 'Failed to export backup' });
    }
  });

  app.post('/api/restore', async (req: Request, res: Response) => {
    try {
      // Take a safety snapshot before overwriting database state
      await createDatabaseBackup('pre-restore').catch((err) => {
        console.warn('Pre-restore snapshot skipped:', err);
      });

      const restored = restoreJsonBackup(req.body);
      res.json(restored);
    } catch (err: any) {
      console.error('POST /api/restore error:', err);
      res.status(400).json({ error: err?.message || 'Failed to restore backup' });
    }
  });

  app.get('/api/backups', (_req: Request, res: Response) => {
    try {
      res.json({
        backups: listDatabaseBackups(),
        stats: getDatabaseStats(),
      });
    } catch (err) {
      console.error('GET /api/backups error:', err);
      res.status(500).json({ error: 'Failed to list database backups' });
    }
  });

  app.post('/api/backups/run', async (_req: Request, res: Response) => {
    try {
      const backup = await createDatabaseBackup('manual');
      res.status(201).json({
        backup,
        backups: listDatabaseBackups(),
        stats: getDatabaseStats(),
      });
    } catch (err: any) {
      console.error('POST /api/backups/run error:', err);
      res.status(500).json({ error: err?.message || 'Failed to create database backup' });
    }
  });

  app.get('/api/backups/download/:filename', (req: Request, res: Response) => {
    try {
      const safePath = resolveSafeBackupPath(req.params.filename);
      res.download(safePath, req.params.filename);
    } catch (err: any) {
      console.warn('GET /api/backups/download error:', err);
      res.status(404).json({ error: 'Backup file not found' });
    }
  });

  // --- Vite Dev Middleware or Static Production Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    startBackupScheduler();
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down server and checkpointing SQLite...`);
    stopBackupScheduler();
    server.close(() => {
      closeDatabaseGracefully();
      process.exit(0);
    });
    // Force close if connections linger
    setTimeout(() => {
      closeDatabaseGracefully();
      process.exit(0);
    }, 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
