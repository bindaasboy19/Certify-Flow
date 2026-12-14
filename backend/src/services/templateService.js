import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { createCanvas } from '@napi-rs/canvas';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { env } from '../config/env.js';

class NodeCanvasFactory {
  create(width, height) {
    const canvas = createCanvas(Math.max(1, Math.ceil(width)), Math.max(1, Math.ceil(height)));
    const context = canvas.getContext('2d');
    return { canvas, context };
  }

  reset(canvasAndContext, width, height) {
    canvasAndContext.canvas.width = Math.max(1, Math.ceil(width));
    canvasAndContext.canvas.height = Math.max(1, Math.ceil(height));
  }

  destroy(canvasAndContext) {
    canvasAndContext.canvas.width = 0;
    canvasAndContext.canvas.height = 0;
    canvasAndContext.canvas = null;
    canvasAndContext.context = null;
  }
}

async function rasterizePdfFirstPage(pdfBuffer) {
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(pdfBuffer),
    canvasFactory: new NodeCanvasFactory(),
    useSystemFonts: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  try {
    const page = await pdfDoc.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    // Target ~2200px on the longest edge for crisp print/email rendering
    const maxEdge = Math.max(baseViewport.width, baseViewport.height);
    const targetScale = Math.max(1.5, Math.min(4, 2200 / maxEdge));
    const viewport = page.getViewport({ scale: targetScale });

    const factory = new NodeCanvasFactory();
    const { canvas, context } = factory.create(viewport.width, viewport.height);

    // Fill white background in case PDF page is transparent
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: context,
      viewport,
    }).promise;

    return canvas.toBuffer('image/png');
  } finally {
    await pdfDoc.destroy();
  }
}

export async function normalizeUploadedTemplate({ buffer, mimeType, originalname }) {
  fs.mkdirSync(env.paths.templatesDir, { recursive: true });

  const ext = path.extname(originalname || '').toLowerCase();
  const isPdf = mimeType === 'application/pdf' || ext === '.pdf';

  let pngBuffer;
  if (isPdf) {
    pngBuffer = await rasterizePdfFirstPage(buffer);
  } else {
    // Normalize orientation + convert to crisp PNG; cap extreme dimensions to 3200px max edge
    const image = sharp(buffer).rotate();
    const meta = await image.metadata();
    const maxDim = Math.max(meta.width || 0, meta.height || 0);
    if (maxDim > 3200) {
      pngBuffer = await image
        .resize({ width: 3200, height: 3200, fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
    } else {
      pngBuffer = await image.png().toBuffer();
    }
  }

  const finalMeta = await sharp(pngBuffer).metadata();
  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.png`;
  const absPath = path.join(env.paths.templatesDir, filename);
  await fs.promises.writeFile(absPath, pngBuffer);

  return {
    canonicalImageFilename: filename,
    absPath,
    pngBuffer,
    naturalWidth: finalMeta.width,
    naturalHeight: finalMeta.height,
  };
}

export function resolveTemplateImagePath(canonicalImageFilename) {
  const safeName = path.basename(canonicalImageFilename);
  const fullPath = path.join(env.paths.templatesDir, safeName);
  return fs.existsSync(fullPath) ? fullPath : null;
}
