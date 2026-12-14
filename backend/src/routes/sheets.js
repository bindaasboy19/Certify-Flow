import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  fetchGoogleSheetCsvBuffer,
  parseSpreadsheetBuffer,
  validateMappedRecipients,
} from '../services/sheetService.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

router.post('/parse-file', upload.single('sheet'), (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a .xlsx, .xls, or .csv file.' });
    }
    const parsed = parseSpreadsheetBuffer(req.file.buffer, req.file.originalname);
    const validation = validateMappedRecipients(
      parsed.rows,
      parsed.detectedMapping.nameColumn,
      parsed.detectedMapping.emailColumn
    );

    return res.json({
      sourceType: 'file_upload',
      ...parsed,
      validation,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/parse-url', async (req, res, next) => {
  try {
    const schema = z.object({ url: z.string().url() });
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: 'Please enter a valid Google Sheets URL.' });
    }

    const csvBuffer = await fetchGoogleSheetCsvBuffer(result.data.url);
    const parsed = parseSpreadsheetBuffer(csvBuffer, 'Google Sheet');
    const validation = validateMappedRecipients(
      parsed.rows,
      parsed.detectedMapping.nameColumn,
      parsed.detectedMapping.emailColumn
    );

    return res.json({
      sourceType: 'google_sheet_url',
      ...parsed,
      validation,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/validate', (req, res, next) => {
  try {
    const schema = z.object({
      rows: z.array(z.record(z.any())),
      nameColumn: z.string().min(1),
      emailColumn: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid rows or column mapping.' });
    }

    const validation = validateMappedRecipients(
      parsed.data.rows,
      parsed.data.nameColumn,
      parsed.data.emailColumn
    );
    return res.json({ validation });
  } catch (err) {
    return next(err);
  }
});

export default router;
