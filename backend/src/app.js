import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { env } from './config/env.js';
import { getDatabaseHealth } from './config/db.js';
import { initFonts } from './services/fontService.js';
import { getMailConfigStatus } from './services/mailService.js';
import fontsRouter from './routes/fonts.js';
import templatesRouter from './routes/templates.js';
import sheetsRouter from './routes/sheets.js';
import campaignsRouter from './routes/campaigns.js';

export function createApp() {
  initFonts();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      db: getDatabaseHealth(),
      aiConfigured: Boolean(env.geminiApiKey),
      aiModel: env.geminiModel,
      mail: getMailConfigStatus(),
    });
  });

  app.use('/api/fonts', fontsRouter);
  app.use('/api/templates', templatesRouter);
  app.use('/api/sheets', sheetsRouter);
  app.use('/api/campaigns', campaignsRouter);

  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: `Upload error: ${err.message}` });
    }
    const status = err.status || 400;
    console.error('API Error:', err?.message || err);
    return res.status(status).json({ error: err?.message || 'Unexpected server error' });
  });

  return app;
}
