import mongoose from 'mongoose';
import { DEFAULT_PLACEMENT_BOX } from '../../../shared/fitText.js';

const placementBoxSchema = new mongoose.Schema(
  {
    ymin: { type: Number, required: true, min: 0, max: 1000, default: DEFAULT_PLACEMENT_BOX.ymin },
    xmin: { type: Number, required: true, min: 0, max: 1000, default: DEFAULT_PLACEMENT_BOX.xmin },
    ymax: { type: Number, required: true, min: 0, max: 1000, default: DEFAULT_PLACEMENT_BOX.ymax },
    xmax: { type: Number, required: true, min: 0, max: 1000, default: DEFAULT_PLACEMENT_BOX.xmax },
    textAlign: { type: String, enum: ['left', 'center', 'right'], default: 'center' },
  },
  { _id: false }
);

const templateSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    originalFilename: { type: String, required: true },
    mimeType: { type: String, required: true },
    canonicalImageFilename: { type: String, required: true },
    naturalWidth: { type: Number, required: true },
    naturalHeight: { type: Number, required: true },
    aiAnalysis: {
      usedAi: { type: Boolean, default: false },
      model: { type: String, default: '' },
      nameBox: { type: placementBoxSchema, default: () => ({ ...DEFAULT_PLACEMENT_BOX }) },
      suggestedColorHex: { type: String, default: '#1E293B' },
      suggestedFontCategory: { type: String, enum: ['serif', 'script', 'sans'], default: 'serif' },
      anchorReason: { type: String, default: '' },
      confidence: { type: Number, default: 0 },
    },
    placementBox: {
      type: placementBoxSchema,
      default: () => ({ ...DEFAULT_PLACEMENT_BOX }),
    },
    typography: {
      fontId: { type: String, default: 'playfair-display' },
      colorHex: { type: String, default: '#1E293B' },
      uppercase: { type: Boolean, default: false },
      letterSpacingRatio: { type: Number, default: 0 },
      maxFontPx: { type: Number, default: null },
      minFontPx: { type: Number, default: null },
    },
  },
  { timestamps: true }
);

export const Template = mongoose.model('Template', templateSchema);
