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

  const corsOptions = {
    origin(origin, callback) {
      if (!origin || env.corsOrigins.length === 0) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (env.corsOrigins.includes('*') || env.corsOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    exposedHeaders: ['X-Computed-Font-Size', 'Content-Disposition'],
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  // Allow cross-origin canvas image reads & custom font loading when frontend/backend are separate apps
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  });

  app.use(express.json({ limit: '20mb' }));

  app.get('/', (_req, res) => {
    res.json({ service: 'Certify API', ok: true, health: '/api/health' });
  });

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
