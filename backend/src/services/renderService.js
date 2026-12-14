import fs from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { PDFDocument } from 'pdf-lib';
import { computeAutoFitLayout, drawFittedText } from '../../../shared/fitText.js';
import { getFontById } from './fontService.js';
import { resolveTemplateImagePath } from './templateService.js';

const loadedImageCache = new Map();

async function getCachedBackgroundImage(canonicalImageFilename) {
  if (loadedImageCache.has(canonicalImageFilename)) {
    return loadedImageCache.get(canonicalImageFilename);
  }
  const absPath = resolveTemplateImagePath(canonicalImageFilename);
  if (!absPath) {
    throw new Error(`Certificate template image not found: ${canonicalImageFilename}`);
  }
  const buf = await fs.readFile(absPath);
  const img = await loadImage(buf);
  if (loadedImageCache.size > 20) {
    const firstKey = loadedImageCache.keys().next().value;
    loadedImageCache.delete(firstKey);
  }
  loadedImageCache.set(canonicalImageFilename, img);
  return img;
}

export async function renderCertificate({
  template,
  recipientName,
  outputFormat = 'pdf',
  placementOverride = null,
  typographyOverride = null,
}) {
  const bgImage = await getCachedBackgroundImage(template.canonicalImageFilename);
  const width = template.naturalWidth || bgImage.width;
  const height = template.naturalHeight || bgImage.height;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  ctx.drawImage(bgImage, 0, 0, width, height);

  const placement = placementOverride || template.placementBox;
  const typography = {
    ...(template.typography?.toObject ? template.typography.toObject() : template.typography),
    ...(typographyOverride || {}),
  };

  const fontMeta = getFontById(typography.fontId);
  const layout = computeAutoFitLayout({
    ctx,
    text: recipientName,
    box: placement,
    canvasWidth: width,
    canvasHeight: height,
    fontFamily: fontMeta.family,
    fontWeight: fontMeta.weight || 'normal',
    letterSpacingRatio: Number(typography.letterSpacingRatio || 0),
    uppercase: Boolean(typography.uppercase),
    maxFontPx: typography.maxFontPx || null,
    minFontPx: typography.minFontPx || null,
  });

  drawFittedText(ctx, layout, typography.colorHex || '#1E293B');

  const pngBuffer = canvas.toBuffer('image/png');

  if (outputFormat === 'png') {
    return {
      buffer: pngBuffer,
      mimeType: 'image/png',
      extension: 'png',
      layout,
      fontLabel: fontMeta.label,
    };
  }

  // Wrap crisp PNG in a properly scaled single-page PDF
  const pdfDoc = await PDFDocument.create();
  const embeddedPng = await pdfDoc.embedPng(pngBuffer);
  const maxPdfPoints = 842; // A4 long edge in pt
  const scale = maxPdfPoints / Math.max(width, height);
  const pageWidth = width * scale;
  const pageHeight = height * scale;

  const page = pdfDoc.addPage([pageWidth, pageHeight]);
  page.drawImage(embeddedPng, {
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
  });

  const pdfBytes = await pdfDoc.save();
  return {
    buffer: Buffer.from(pdfBytes),
    mimeType: 'application/pdf',
    extension: 'pdf',
    layout,
    fontLabel: fontMeta.label,
  };
}
