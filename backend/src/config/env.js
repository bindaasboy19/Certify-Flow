import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..', '..');

function normalizeSmtpHost(raw) {
  const host = (raw || '').trim();
  if (host.toLowerCase() === 'gmail.com') {
    console.warn('SMTP_HOST was set to "gmail.com"; normalizing to "smtp.gmail.com".');
    return 'smtp.gmail.com';
  }
  return host;
}

const smtpPort = Number(process.env.SMTP_PORT || 587);
const corsOrigins = String(process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  port: Number(process.env.PORT || 5001),
  corsOrigins,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/certify',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-4-hydrogen').trim(),
  smtp: {
    host: normalizeSmtpHost(process.env.SMTP_HOST),
    port: smtpPort,
    secure:
      smtpPort === 465
        ? true
        : String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').trim(),
    fromName: (process.env.SMTP_FROM_NAME || 'Certify').trim(),
    fromEmail: (process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || 'certificates@example.com').trim(),
  },
  mailConcurrency: Math.max(1, Number(process.env.MAIL_CONCURRENCY || 2)),
  mailDelayMs: Math.max(0, Number(process.env.MAIL_DELAY_MS || 400)),
  paths: {
    backendRoot,
    uploadsDir: path.join(backendRoot, 'uploads'),
    templatesDir: path.join(backendRoot, 'uploads', 'templates'),
    fontsDir: path.join(backendRoot, 'assets', 'fonts'),
    customFontsDir: path.join(backendRoot, 'assets', 'fonts', 'custom'),
  },
};
