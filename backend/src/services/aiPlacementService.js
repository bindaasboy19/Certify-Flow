import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { clampPlacementBox, DEFAULT_PLACEMENT_BOX } from '../../../shared/fitText.js';

const PLACEMENT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    nameBox: {
      type: 'object',
      properties: {
        ymin: { type: 'number', description: 'Top edge in 0-1000 normalized image coordinates' },
        xmin: { type: 'number', description: 'Left edge in 0-1000 normalized image coordinates' },
        ymax: { type: 'number', description: 'Bottom edge in 0-1000 normalized image coordinates' },
        xmax: { type: 'number', description: 'Right edge in 0-1000 normalized image coordinates' },
      },
      required: ['ymin', 'xmin', 'ymax', 'xmax'],
    },
    textAlign: {
      type: 'string',
      enum: ['center', 'left', 'right'],
    },
    suggestedColorHex: {
      type: 'string',
      description: '6-digit hex color like #1B263B with strong visual contrast against the background inside nameBox',
    },
    suggestedFontCategory: {
      type: 'string',
      enum: ['script', 'serif', 'sans'],
    },
    anchorReason: {
      type: 'string',
      description: 'Short explanation of where the recipient name box was placed',
    },
    confidence: {
      type: 'number',
      description: 'Confidence score between 0 and 1',
    },
  },
  required: [
    'nameBox',
    'textAlign',
    'suggestedColorHex',
    'suggestedFontCategory',
    'anchorReason',
    'confidence',
  ],
};

function sanitizeHexColor(hex, fallback = '#1E293B') {
  if (typeof hex !== 'string') return fallback;
  const trimmed = hex.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(trimmed) ? trimmed : fallback;
}

async function computeFallbackAnalysis(pngBuffer, reasonPrefix = '') {
  const image = sharp(pngBuffer);
  const meta = await image.metadata();
  const width = meta.width || 1000;
  const height = meta.height || 700;

  // Sample brightness of central region where recipient names usually sit
  const cropLeft = Math.round(width * 0.25);
  const cropTop = Math.round(height * 0.4);
  const cropWidth = Math.max(10, Math.round(width * 0.5));
  const cropHeight = Math.max(10, Math.round(height * 0.14));

  let suggestedColorHex = '#1E293B';
  try {
    const stats = await image
      .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
      .stats();
    const [r, g, b] = stats.channels.map((c) => c.mean);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    suggestedColorHex = luminance < 0.45 ? '#F8FAFC' : '#1E293B';
  } catch {
    suggestedColorHex = '#1E293B';
  }

  return {
    usedAi: false,
    model: '',
    nameBox: { ...DEFAULT_PLACEMENT_BOX },
    suggestedColorHex,
    suggestedFontCategory: 'serif',
    anchorReason:
      reasonPrefix ||
      'Heuristic center band selected (add GEMINI_API_KEY in backend/.env for AI vision placement). Drag handles to adjust.',
    confidence: 0.45,
  };
}

export async function analyzeCertificatePlacement(pngBuffer) {
  if (!env.geminiApiKey) {
    return computeFallbackAnalysis(pngBuffer);
  }

  try {
    // Resize to max 1280px JPEG for fast, crisp multimodal analysis
    const compressedBuffer = await sharp(pngBuffer)
      .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 88 })
      .toBuffer();

    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

    const prompt = [
      'Analyze this certificate template image and determine the exact bounding box where the recipient full name should be rendered.',
      'Rules:',
      '1. Coordinates must be normalized integers from 0 to 1000 relative to the full image (ymin=top, xmin=left, ymax=bottom, xmax=right).',
      '2. Locate the blank space or printed underline intended for the recipient name — typically below phrases like "is proudly presented to", "awarded to", "certifies that", and above course/date/signature blocks.',
      '3. Make the horizontal span (xmin to xmax) generous enough to fit both short and long names cleanly inside the certificate inner border without touching decorative frames or side graphics.',
      '4. Do not overlap any existing printed text, underline strokes, seals, or signatures. If there is a horizontal underline, set ymax just slightly above that underline so text sits neatly on top.',
      '5. Choose suggestedColorHex matching the certificate aesthetic with high contrast against the background inside nameBox.',
      '6. Pick suggestedFontCategory ("script", "serif", or "sans") that harmonizes with the certificate typography.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: env.geminiModel,
      input: [
        {
          type: 'image',
          mime_type: 'image/jpeg',
          data: compressedBuffer.toString('base64'),
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PLACEMENT_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text || '';
    const parsed = JSON.parse(rawText);

    const clampedBox = clampPlacementBox({
      ...parsed.nameBox,
      textAlign: parsed.textAlign,
    });

    return {
      usedAi: true,
      model: env.geminiModel,
      nameBox: clampedBox,
      suggestedColorHex: sanitizeHexColor(parsed.suggestedColorHex, '#1E293B'),
      suggestedFontCategory: ['script', 'serif', 'sans'].includes(parsed.suggestedFontCategory)
        ? parsed.suggestedFontCategory
        : 'serif',
      anchorReason: parsed.anchorReason || 'AI detected optimal blank name area.',
      confidence: Math.max(0, Math.min(1, Number(parsed.confidence ?? 0.9))),
    };
  } catch (err) {
    console.warn('Gemini placement analysis failed, falling back to heuristic:', err?.message || err);
    return computeFallbackAnalysis(
      pngBuffer,
      `AI analysis unavailable (${err?.message || 'error'}). Used heuristic center band — drag handles to adjust.`
    );
  }
}
