import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import { Template } from '../models/Template.js';
import { normalizeUploadedTemplate, resolveTemplateImagePath } from '../services/templateService.js';
import { analyzeCertificatePlacement } from '../services/aiPlacementService.js';
import { renderCertificate } from '../services/renderService.js';
import { listFonts } from '../services/fontService.js';
import { clampPlacementBox } from '../../../shared/fitText.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const okMime = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf'].includes(
      file.mimetype
    );
    const okExt = /\.(png|jpe?g|webp|pdf)$/i.test(file.originalname || '');
    if (okMime || okExt) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported certificate format. Please upload PNG, JPG, WEBP, or PDF.'));
    }
  },
});

const DEFAULT_FONT_BY_CATEGORY = {
  script: 'great-vibes',
  serif: 'playfair-display',
  sans: 'montserrat',
};

const updateTemplateSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  placementBox: z
    .object({
      ymin: z.number().min(0).max(1000),
      xmin: z.number().min(0).max(1000),
      ymax: z.number().min(0).max(1000),
      xmax: z.number().min(0).max(1000),
      textAlign: z.enum(['left', 'center', 'right']).optional(),
    })
    .optional(),
  typography: z
    .object({
      fontId: z.string().min(1).optional(),
      colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
      uppercase: z.boolean().optional(),
      letterSpacingRatio: z.number().min(-0.05).max(0.4).optional(),
      maxFontPx: z.number().positive().nullable().optional(),
      minFontPx: z.number().positive().nullable().optional(),
    })
    .optional(),
});

router.get('/', async (_req, res, next) => {
  try {
    const templates = await Template.find().sort({ createdAt: -1 }).limit(20).lean();
    res.json({ templates });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const template = await Template.findById(req.params.id).lean();
    if (!template) return res.status(404).json({ error: 'Template not found.' });
    return res.json({ template });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/image', async (req, res, next) => {
  try {
    const template = await Template.findById(req.params.id).lean();
    if (!template) return res.status(404).json({ error: 'Template not found.' });
    const imgPath = resolveTemplateImagePath(template.canonicalImageFilename);
    if (!imgPath) return res.status(404).json({ error: 'Template image missing on disk.' });
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.sendFile(imgPath);
  } catch (err) {
    return next(err);
  }
});

router.post('/upload', upload.single('certificate'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a certificate file (PNG, JPG, WEBP, or PDF).' });
    }

    const normalized = await normalizeUploadedTemplate({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      originalname: req.file.originalname,
    });

    const aiAnalysis = await analyzeCertificatePlacement(normalized.pngBuffer);
    const defaultFontId = DEFAULT_FONT_BY_CATEGORY[aiAnalysis.suggestedFontCategory] || 'playfair-display';

    const title =
      (req.body?.title || '').trim() ||
      req.file.originalname.replace(/\.[^.]+$/, '') ||
      'Certificate Template';

    const template = await Template.create({
      title,
      originalFilename: req.file.originalname,
      mimeType: req.file.mimetype,
      canonicalImageFilename: normalized.canonicalImageFilename,
      naturalWidth: normalized.naturalWidth,
      naturalHeight: normalized.naturalHeight,
      aiAnalysis,
      placementBox: aiAnalysis.nameBox,
      typography: {
        fontId: defaultFontId,
        colorHex: aiAnalysis.suggestedColorHex || '#1E293B',
        uppercase: false,
        letterSpacingRatio: 0,
      },
    });

    return res.status(201).json({
      template,
      fonts: listFonts(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/reanalyze', async (req, res, next) => {
  try {
    const template = await Template.findById(req.params.id);
    if (!template) return res.status(404).json({ error: 'Template not found.' });

    const imgPath = resolveTemplateImagePath(template.canonicalImageFilename);
    if (!imgPath) return res.status(404).json({ error: 'Template image missing on disk.' });

    const fs = await import('node:fs/promises');
    const pngBuffer = await fs.readFile(imgPath);
    const aiAnalysis = await analyzeCertificatePlacement(pngBuffer);

    template.aiAnalysis = aiAnalysis;
    template.placementBox = aiAnalysis.nameBox;
    template.typography.colorHex = aiAnalysis.suggestedColorHex || template.typography.colorHex;
    await template.save();

    return res.json({ template });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const parsed = updateTemplateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid template update' });
    }

    const template = await Template.findById(req.params.id);
    if (!template) return res.status(404).json({ error: 'Template not found.' });

    if (parsed.data.title !== undefined) {
      template.title = parsed.data.title;
    }
    if (parsed.data.placementBox) {
      template.placementBox = clampPlacementBox(parsed.data.placementBox);
    }
    if (parsed.data.typography) {
      template.typography = {
        ...template.typography.toObject(),
        ...parsed.data.typography,
      };
    }

    await template.save();
    return res.json({ template });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/render-preview', async (req, res, next) => {
  try {
    const template = await Template.findById(req.params.id);
    if (!template) return res.status(404).json({ error: 'Template not found.' });

    const demoName = String(req.body?.demoName || 'Aarav Sharma').trim() || 'Aarav Sharma';
    const outputFormat = req.body?.outputFormat === 'png' ? 'png' : 'pdf';
    const placementOverride = req.body?.placementBox ? clampPlacementBox(req.body.placementBox) : null;
    const typographyOverride = req.body?.typography || null;

    const rendered = await renderCertificate({
      template,
      recipientName: demoName,
      outputFormat,
      placementOverride,
      typographyOverride,
    });

    const safeFile = demoName.replace(/[^a-zA-Z0-9 _-]+/g, '').trim().replace(/\s+/g, '_') || 'Demo';
    res.setHeader('Content-Type', rendered.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeFile}_Certificate_Preview.${rendered.extension}"`
    );
    res.setHeader('X-Computed-Font-Size', String(rendered.layout.fontSize));
    return res.send(rendered.buffer);
  } catch (err) {
    return next(err);
  }
});

export default router;
