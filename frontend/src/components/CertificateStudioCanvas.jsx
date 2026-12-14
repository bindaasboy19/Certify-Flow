import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Sparkles } from 'lucide-react';
import { getTemplateImageUrl } from '../services/api.js';
import {
  clampPlacementBox,
  computeAutoFitLayout,
  drawFittedText,
} from '../utils/fitText.js';

const MIN_BOX_W = 60;
const MIN_BOX_H = 30;

const HANDLES = [
  { id: 'nw', cursor: 'nwse-resize', pos: '-top-1.5 -left-1.5' },
  { id: 'n', cursor: 'ns-resize', pos: '-top-1.5 left-1/2 -translate-x-1/2' },
  { id: 'ne', cursor: 'nesw-resize', pos: '-top-1.5 -right-1.5' },
  { id: 'e', cursor: 'ew-resize', pos: 'top-1/2 -translate-y-1/2 -right-1.5' },
  { id: 'se', cursor: 'nwse-resize', pos: '-bottom-1.5 -right-1.5' },
  { id: 's', cursor: 'ns-resize', pos: '-bottom-1.5 left-1/2 -translate-x-1/2' },
  { id: 'sw', cursor: 'nesw-resize', pos: '-bottom-1.5 -left-1.5' },
  { id: 'w', cursor: 'ew-resize', pos: 'top-1/2 -translate-y-1/2 -left-1.5' },
];

export default function CertificateStudioCanvas({
  template,
  placementBox,
  typography,
  selectedFont,
  fontLoadVersion,
  demoName,
  showGuide = true,
  isScanning = false,
  zoomPercent = 100,
  onChangePlacement,
  onCommitPlacement,
  onLayoutComputed,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const scanOverlayRef = useRef(null);
  const latestBoxRef = useRef(placementBox);
  const [bgImage, setBgImage] = useState(null);
  const [dragState, setDragState] = useState(null);

  latestBoxRef.current = placementBox;

  useEffect(() => {
    if (!template?._id) return;
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (active) setBgImage(img);
    };
    img.src = getTemplateImageUrl(
      template._id,
      template.updatedAt || template.createdAt || ''
    );
    return () => {
      active = false;
    };
  }, [template?._id, template?.canonicalImageFilename]);

  // GSAP AI scanning laser sweep animation
  useEffect(() => {
    if (!isScanning || !scanOverlayRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.ai-scan-line',
        { top: '4%' },
        {
          top: '94%',
          duration: 1.15,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        }
      );
      gsap.fromTo(
        '.ai-scan-reticle',
        { opacity: 0.45, scale: 0.98 },
        {
          opacity: 1,
          scale: 1,
          duration: 0.7,
          repeat: -1,
          yoyo: true,
          ease: 'power1.inOut',
        }
      );
    }, scanOverlayRef);
    return () => ctx.revert();
  }, [isScanning]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bgImage || !template || !selectedFont) return;

    const width = template.naturalWidth || bgImage.width;
    const height = template.naturalHeight || bgImage.height;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(bgImage, 0, 0, width, height);

    const layout = computeAutoFitLayout({
      ctx,
      text: demoName,
      box: placementBox,
      canvasWidth: width,
      canvasHeight: height,
      fontFamily: selectedFont.family,
      fontWeight: selectedFont.weight || 'normal',
      letterSpacingRatio: Number(typography.letterSpacingRatio || 0),
      uppercase: Boolean(typography.uppercase),
      maxFontPx: typography.maxFontPx || null,
      minFontPx: typography.minFontPx || null,
    });

    drawFittedText(ctx, layout, typography.colorHex || '#1E293B');
    onLayoutComputed?.(layout);
  }, [
    bgImage,
    template,
    placementBox,
    typography,
    selectedFont,
    fontLoadVersion,
    demoName,
  ]);

  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const dxNorm = ((e.clientX - dragState.startX) / rect.width) * 1000;
      const dyNorm = ((e.clientY - dragState.startY) / rect.height) * 1000;
      const start = dragState.startBox;

      let { xmin, xmax, ymin, ymax } = start;

      if (dragState.mode === 'move') {
        const w = start.xmax - start.xmin;
        const h = start.ymax - start.ymin;
        xmin = Math.max(0, Math.min(1000 - w, Math.round(start.xmin + dxNorm)));
        ymin = Math.max(0, Math.min(1000 - h, Math.round(start.ymin + dyNorm)));
        xmax = xmin + w;
        ymax = ymin + h;
      } else {
        if (dragState.mode.includes('w')) {
          xmin = Math.max(0, Math.min(start.xmax - MIN_BOX_W, Math.round(start.xmin + dxNorm)));
        }
        if (dragState.mode.includes('e')) {
          xmax = Math.min(1000, Math.max(start.xmin + MIN_BOX_W, Math.round(start.xmax + dxNorm)));
        }
        if (dragState.mode.includes('n')) {
          ymin = Math.max(0, Math.min(start.ymax - MIN_BOX_H, Math.round(start.ymin + dyNorm)));
        }
        if (dragState.mode.includes('s')) {
          ymax = Math.min(1000, Math.max(start.ymin + MIN_BOX_H, Math.round(start.ymax + dyNorm)));
        }
      }

      onChangePlacement(
        clampPlacementBox({
          ...start,
          xmin,
          xmax,
          ymin,
          ymax,
        })
      );
    };

    const handlePointerUp = () => {
      setDragState(null);
      onCommitPlacement?.(latestBoxRef.current);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragState, onChangePlacement, onCommitPlacement]);

  const startDrag = (e, mode) => {
    e.preventDefault();
    e.stopPropagation();
    setDragState({
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startBox: { ...placementBox },
    });
  };

  return (
    <div className="studio-mat rounded-2xl border border-[#E6EAF2] p-4 sm:p-6 overflow-auto max-h-[680px]">
      <div
        ref={containerRef}
        style={{ width: zoomPercent === 'fit' ? '100%' : `${zoomPercent}%`, minWidth: '320px' }}
        className="relative mx-auto select-none transition-[width] duration-200 ease-out"
      >
        <canvas
          ref={canvasRef}
          width={template?.naturalWidth || 1600}
          height={template?.naturalHeight || 1100}
          className="block w-full h-auto rounded-xl shadow-[0_14px_40px_-10px_rgba(23,37,84,0.22)] bg-white ring-1 ring-slate-200/80"
        />

        {/* Interactive AI / User Placement Region */}
        {showGuide && bgImage && !isScanning && (
          <div
            onPointerDown={(e) => startDrag(e, 'move')}
            title="Drag to reposition recipient name box"
            style={{
              left: `${placementBox.xmin / 10}%`,
              top: `${placementBox.ymin / 10}%`,
              width: `${(placementBox.xmax - placementBox.xmin) / 10}%`,
              height: `${(placementBox.ymax - placementBox.ymin) / 10}%`,
            }}
            className="absolute cursor-move rounded-md border-2 border-dashed border-[#3B5BDB] bg-[#3B5BDB]/8 transition-colors hover:bg-[#3B5BDB]/12"
          >
            {/* Subtle Gold Corner Reticles */}
            <span className="pointer-events-none absolute -top-7 left-0 inline-flex items-center gap-1 rounded-md bg-[#172554] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white shadow-sm">
              <Sparkles className="w-2.5 h-2.5 text-[#D6B56D]" />
              NAME AREA (DRAG TO MOVE)
            </span>

            {HANDLES.map((h) => (
              <div
                key={h.id}
                onPointerDown={(e) => startDrag(e, h.id)}
                style={{ cursor: h.cursor }}
                className={`absolute h-3 w-3 rounded-full border-2 border-[#3B5BDB] bg-white shadow-sm hover:scale-125 transition-transform ${h.pos}`}
              />
            ))}
          </div>
        )}

        {/* AI Scanning Animation Overlay */}
        {isScanning && (
          <div
            ref={scanOverlayRef}
            className="absolute inset-0 rounded-xl bg-[#172554]/30 backdrop-blur-[1.5px] overflow-hidden flex items-center justify-center"
          >
            {/* Scanning Laser Bar */}
            <div
              className="ai-scan-line absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#D6B56D] to-transparent shadow-[0_0_24px_6px_rgba(59,91,219,0.75)]"
              style={{ top: '10%' }}
            />

            {/* Reticle Detection Indicator */}
            <div className="ai-scan-reticle relative z-10 rounded-2xl border border-[#D6B56D]/50 bg-[#172554]/90 px-5 py-3.5 text-white shadow-xl flex items-center gap-3">
              <div className="h-8 w-8 rounded-xl bg-[#3B5BDB] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#D6B56D] animate-pulse" />
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wide">
                  Finding Name Spot...
                </p>
                <p className="text-[11px] text-slate-300">
                  Checking layout, spacing, and text color
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
