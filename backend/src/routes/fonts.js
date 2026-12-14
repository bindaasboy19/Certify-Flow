import express from 'express';
import multer from 'multer';
import path from 'node:path';
import {
  listFonts,
  registerCustomFont,
  resolveFontFilePath,
} from '../services/fontService.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const MIME_BY_EXT = {
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

router.get('/', (_req, res) => {
  res.json({ fonts: listFonts() });
});

router.get('/file/custom/:filename', (req, res) => {
  const filePath = resolveFontFilePath(req.params.filename, true);
  if (!filePath) return res.status(404).json({ error: 'Font file not found.' });
  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.sendFile(filePath);
});

router.get('/file/:filename', (req, res) => {
  const filePath = resolveFontFilePath(req.params.filename, false);
  if (!filePath) return res.status(404).json({ error: 'Font file not found.' });
  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.sendFile(filePath);
});

router.post('/upload', upload.single('font'), (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a .ttf, .otf, .woff, or .woff2 font file.' });
    }
    const font = registerCustomFont({
      originalname: req.file.originalname,
      buffer: req.file.buffer,
      label: req.body?.label,
      category: req.body?.category,
    });
    return res.status(201).json({ font, fonts: listFonts() });
  } catch (err) {
    return next(err);
  }
});

export default router;
