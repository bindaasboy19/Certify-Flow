/**
 * Shared coordinate conversion, auto-fit font sizing, and canvas text drawing.
 * Used identically by the React live preview canvas and Node.js certificate renderer.
 */

export const DEFAULT_PLACEMENT_BOX = {
  ymin: 420,
  xmin: 150,
  ymax: 520,
  xmax: 850,
  textAlign: 'center',
};

export function clampPlacementBox(box = {}) {
  const xmin = Math.max(0, Math.min(980, Number(box.xmin ?? DEFAULT_PLACEMENT_BOX.xmin)));
  const ymin = Math.max(0, Math.min(980, Number(box.ymin ?? DEFAULT_PLACEMENT_BOX.ymin)));
  const xmax = Math.max(xmin + 20, Math.min(1000, Number(box.xmax ?? DEFAULT_PLACEMENT_BOX.xmax)));
  const ymax = Math.max(ymin + 20, Math.min(1000, Number(box.ymax ?? DEFAULT_PLACEMENT_BOX.ymax)));
  const textAlign = ['left', 'center', 'right'].includes(box.textAlign) ? box.textAlign : 'center';

  return { ymin, xmin, ymax, xmax, textAlign };
}

export function normalizedBoxToPixels(box, canvasWidth, canvasHeight) {
  const safe = clampPlacementBox(box);
  const x = (safe.xmin / 1000) * canvasWidth;
  const y = (safe.ymin / 1000) * canvasHeight;
  const width = ((safe.xmax - safe.xmin) / 1000) * canvasWidth;
  const height = ((safe.ymax - safe.ymin) / 1000) * canvasHeight;

  return {
    x,
    y,
    width,
    height,
    textAlign: safe.textAlign,
  };
}

export function measureTextWithSpacing(ctx, text, letterSpacingPx = 0) {
  const metrics = ctx.measureText(text);
  const extraSpacing = text.length > 1 ? (text.length - 1) * letterSpacingPx : 0;
  return {
    width: metrics.width + extraSpacing,
    ascent: metrics.actualBoundingBoxAscent ?? 0,
    descent: metrics.actualBoundingBoxDescent ?? 0,
  };
}

export function computeAutoFitLayout({
  ctx,
  text,
  box,
  canvasWidth,
  canvasHeight,
  fontFamily,
  fontWeight = 'normal',
  fontStyle = 'normal',
  letterSpacingRatio = 0,
  uppercase = false,
  maxFontPx = null,
  minFontPx = null,
  paddingXRatio = 0.06,
  paddingYRatio = 0.14,
}) {
  const rawText = (text ?? '').trim() || 'Participant Name';
  const displayText = uppercase ? rawText.toUpperCase() : rawText;
  const pixelBox = normalizedBoxToPixels(box, canvasWidth, canvasHeight);

  const usableWidth = Math.max(20, pixelBox.width * (1 - paddingXRatio));
  const usableHeight = Math.max(12, pixelBox.height * (1 - paddingYRatio));

  const scaleFactor = canvasHeight / 1000;
  const minBound = Math.max(8, minFontPx ? minFontPx * scaleFactor : Math.round(14 * scaleFactor));
  const maxBound = Math.max(
    minBound,
    Math.min(
      usableHeight * 0.95,
      maxFontPx ? maxFontPx * scaleFactor : usableHeight * 0.9
    )
  );

  const measureAt = (sizePx) => {
    ctx.font = `${fontStyle} ${fontWeight} ${sizePx}px "${fontFamily}"`;
    const spacingPx = sizePx * letterSpacingRatio;
    const m = measureTextWithSpacing(ctx, displayText, spacingPx);
    const ascent = m.ascent > 0 ? m.ascent : sizePx * 0.76;
    const descent = m.descent > 0 ? m.descent : sizePx * 0.24;
    return {
      width: m.width,
      ascent,
      descent,
      height: ascent + descent,
      spacingPx,
    };
  };

  let low = minBound;
  let high = maxBound;
  let bestSize = minBound;
  let bestMetrics = measureAt(minBound);

  for (let i = 0; i < 20; i += 1) {
    const mid = (low + high) / 2;
    const m = measureAt(mid);
    if (m.width <= usableWidth && m.height <= usableHeight) {
      bestSize = mid;
      bestMetrics = m;
      low = mid;
    } else {
      high = mid;
    }
  }

  let overflowWarning = false;
  if (bestMetrics.width > usableWidth || bestMetrics.height > usableHeight) {
    overflowWarning = true;
    const hardFloor = 8;
    let floorLow = hardFloor;
    let floorHigh = minBound;
    let fallbackSize = hardFloor;
    let fallbackMetrics = measureAt(hardFloor);

    for (let i = 0; i < 16; i += 1) {
      const mid = (floorLow + floorHigh) / 2;
      const m = measureAt(mid);
      if (m.width <= usableWidth && m.height <= usableHeight) {
        fallbackSize = mid;
        fallbackMetrics = m;
        floorLow = mid;
      } else {
        floorHigh = mid;
      }
    }
    bestSize = fallbackSize;
    bestMetrics = fallbackMetrics;
  }

  const finalFontSize = Math.round(bestSize * 10) / 10;
  const finalMetrics = measureAt(finalFontSize);

  const padX = (pixelBox.width * paddingXRatio) / 2;
  let anchorX = pixelBox.x + pixelBox.width / 2;
  if (pixelBox.textAlign === 'left') {
    anchorX = pixelBox.x + padX;
  } else if (pixelBox.textAlign === 'right') {
    anchorX = pixelBox.x + pixelBox.width - padX;
  }

  // Center visible glyph bounds vertically inside the box
  const visualCenterY = pixelBox.y + pixelBox.height / 2;
  const baselineY = visualCenterY + (finalMetrics.ascent - finalMetrics.descent) / 2;

  return {
    displayText,
    fontSize: finalFontSize,
    normalizedFontSizeAt1000: Math.round((finalFontSize / scaleFactor) * 10) / 10,
    fontString: `${fontStyle} ${fontWeight} ${finalFontSize}px "${fontFamily}"`,
    letterSpacingPx: finalMetrics.spacingPx,
    measuredWidth: finalMetrics.width,
    measuredHeight: finalMetrics.height,
    pixelBox,
    anchorX,
    baselineY,
    textAlign: pixelBox.textAlign,
    overflowWarning,
  };
}

export function drawFittedText(ctx, layout, colorHex = '#1E293B') {
  ctx.save();
  ctx.font = layout.fontString;
  ctx.fillStyle = colorHex;
  ctx.textBaseline = 'alphabetic';

  const spacing = layout.letterSpacingPx || 0;
  if (Math.abs(spacing) < 0.05) {
    ctx.textAlign = layout.textAlign;
    ctx.fillText(layout.displayText, layout.anchorX, layout.baselineY);
    ctx.restore();
    return;
  }

  // Manual letter-spacing drawing for identical cross-engine rendering
  ctx.textAlign = 'left';
  let startX = layout.anchorX;
  if (layout.textAlign === 'center') {
    startX = layout.anchorX - layout.measuredWidth / 2;
  } else if (layout.textAlign === 'right') {
    startX = layout.anchorX - layout.measuredWidth;
  }

  let cursorX = startX;
  for (const ch of layout.displayText) {
    ctx.fillText(ch, cursorX, layout.baselineY);
    cursorX += ctx.measureText(ch).width + spacing;
  }
  ctx.restore();
}
