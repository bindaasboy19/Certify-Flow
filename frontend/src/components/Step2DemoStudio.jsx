import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Sparkles,
  RefreshCw,
  RotateCcw,
  Download,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Upload,
  Eye,
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import CertificateStudioCanvas from './CertificateStudioCanvas.jsx';
import { api } from '../services/api.js';
import { clampPlacementBox } from '../../../shared/fitText.js';

const DEMO_PRESETS = [
  { label: 'Short', value: 'Ali' },
  { label: 'Medium', value: 'Aarav Sharma' },
  { label: 'Long', value: 'Dr. Subramanyam Venkatakrishnan' },
];

const FONT_CATEGORY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'script', label: 'Script' },
  { id: 'serif', label: 'Classic' },
  { id: 'sans', label: 'Modern' },
];

const CATEGORY_DISPLAY_NAMES = {
  script: 'Script',
  serif: 'Classic',
  sans: 'Modern',
};

const COLOR_SWATCHES = ['#172554', '#0F172A', '#3B5BDB', '#7C2D12', '#B45309', '#065F46', '#FFFFFF'];
const ZOOM_LEVELS = ['fit', 75, 100, 125, 150];

export default function Step2DemoStudio({
  template,
  fonts,
  fontLoadVersion,
  demoName,
  setDemoName,
  placementBox,
  setPlacementBox,
  typography,
  setTypography,
  longestSheetName,
  initialScanAnim = false,
  onConsumeInitialScan,
  onFontsUpdated,
  onTemplateUpdated,
  onNext,
}) {
  const rootRef = useRef(null);
  const [showGuide, setShowGuide] = useState(true);
  const [zoomPercent, setZoomPercent] = useState('fit');
  const [fontCategoryFilter, setFontCategoryFilter] = useState('all');
  const [layoutMetrics, setLayoutMetrics] = useState(null);

  const [saving, setSaving] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [isInitialScanning, setIsInitialScanning] = useState(initialScanAnim);
  const [downloading, setDownloading] = useState(false);
  const [showFontUpload, setShowFontUpload] = useState(false);
  const [customFontLabel, setCustomFontLabel] = useState('');
  const [customFontCategory, setCustomFontCategory] = useState('script');
  const [uploadingFont, setUploadingFont] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const [history, setHistory] = useState([{ placementBox, typography }]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const pushSnapshot = useCallback(
    (nextBox, nextTypo) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const last = sliced[sliced.length - 1];
        if (
          last &&
          JSON.stringify(last.placementBox) === JSON.stringify(nextBox) &&
          JSON.stringify(last.typography) === JSON.stringify(nextTypo)
        ) {
          return prev;
        }
        const updated = [...sliced.slice(-24), { placementBox: nextBox, typography: nextTypo }];
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx]
  );

  const handleUndo = useCallback(() => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    const snap = history[nextIdx];
    setHistoryIdx(nextIdx);
    setPlacementBox(snap.placementBox);
    setTypography(snap.typography);
  }, [history, historyIdx, setPlacementBox, setTypography]);

  const handleRedo = useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    const snap = history[nextIdx];
    setHistoryIdx(nextIdx);
    setPlacementBox(snap.placementBox);
    setTypography(snap.typography);
  }, [history, historyIdx, setPlacementBox, setTypography]);

  useEffect(() => {
    if (!initialScanAnim) return;
    setIsInitialScanning(true);
    const timer = setTimeout(() => {
      setIsInitialScanning(false);
      onConsumeInitialScan?.();
    }, 1500);
    return () => clearTimeout(timer);
  }, [initialScanAnim, onConsumeInitialScan]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.editor-panel', {
        y: 12,
        opacity: 0,
        duration: 0.38,
        stagger: 0.06,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const selectedFont =
    fonts.find((f) => f.id === typography.fontId) ||
    fonts.find((f) => f.id === 'playfair-display') ||
    fonts[0];

  const filteredFonts =
    fontCategoryFilter === 'all'
      ? fonts
      : fonts.filter((f) => f.category === fontCategoryFilter);

  const updateTypographyWithHistory = (updater) => {
    setTypography((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      pushSnapshot(placementBox, next);
      return next;
    });
  };

  const updateBoxWithHistory = (nextBox) => {
    const clamped = clampPlacementBox(nextBox);
    setPlacementBox(clamped);
    pushSnapshot(clamped, typography);
  };

  const handleSave = async (proceedAfter = false) => {
    setError('');
    setSaving(true);
    try {
      const { template: updated } = await api.updateTemplate(template._id, {
        placementBox,
        typography,
      });
      onTemplateUpdated(updated);
      setStatusMsg('Changes saved.');
      setTimeout(() => setStatusMsg(''), 2500);
      if (proceedAfter) onNext();
    } catch (err) {
      setError(err.message || 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleReanalyze = async () => {
    setError('');
    setReanalyzing(true);
    try {
      const { template: updated } = await api.reanalyzeTemplate(template._id);
      onTemplateUpdated(updated);
      const nextTypo = {
        ...typography,
        colorHex: updated.aiAnalysis?.suggestedColorHex || typography.colorHex,
      };
      setPlacementBox(updated.placementBox);
      setTypography(nextTypo);
      pushSnapshot(updated.placementBox, nextTypo);
    } catch (err) {
      setError(err.message || 'Could not detect placement again.');
    } finally {
      setReanalyzing(false);
    }
  };

  const handleResetToAiBox = () => {
    if (template.aiAnalysis?.nameBox) {
      updateBoxWithHistory({ ...template.aiAnalysis.nameBox });
    }
  };

  const handleDownloadSample = async (format) => {
    setError('');
    setDownloading(true);
    try {
      const { blob } = await api.downloadRenderedPreview(template._id, {
        demoName,
        outputFormat: format,
        placementBox,
        typography,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Demo_Certificate.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };

  const handleUploadCustomFont = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingFont(true);
    try {
      const data = await api.uploadCustomFont(file, customFontLabel, customFontCategory);
      onFontsUpdated(data.fonts);
      updateTypographyWithHistory((prev) => ({ ...prev, fontId: data.font.id }));
      setCustomFontLabel('');
      setShowFontUpload(false);
    } catch (err) {
      setError(err.message || 'Could not upload font.');
    } finally {
      setUploadingFont(false);
    }
  };

  const cycleZoom = (dir) => {
    const idx = ZOOM_LEVELS.indexOf(zoomPercent);
    const nextIdx = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, idx + dir));
    setZoomPercent(ZOOM_LEVELS[nextIdx]);
  };

  const aiConfidencePct = Math.round((template.aiAnalysis?.confidence || 0.45) * 100);

  return (
    <div ref={rootRef} className="space-y-4">
      {/* Top Toolbar */}
      <div className="editor-panel saas-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#172554] truncate">{template.title}</h2>
          <p className="text-[11px] text-[#64748B]">Live Demo Preview</p>
        </div>

        {/* Undo / Redo / Zoom / Box Toggle / Sample Download */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F8F9FC] p-0.5">
            <button
              type="button"
              disabled={historyIdx <= 0}
              onClick={handleUndo}
              title="Undo"
              className="rounded-lg p-1.5 text-[#1E293B] hover:bg-white disabled:opacity-35"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={historyIdx >= history.length - 1}
              onClick={handleRedo}
              title="Redo"
              className="rounded-lg p-1.5 text-[#1E293B] hover:bg-white disabled:opacity-35"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F8F9FC] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => cycleZoom(-1)}
              className="rounded-lg p-1.5 text-[#1E293B] hover:bg-white"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomPercent('fit')}
              className="px-2 py-1 font-semibold text-[#172554] tabular-nums hover:bg-white rounded-lg"
              title="Reset zoom"
            >
              {zoomPercent === 'fit' ? 'Fit' : `${zoomPercent}%`}
            </button>
            <button
              type="button"
              onClick={() => cycleZoom(1)}
              className="rounded-lg p-1.5 text-[#1E293B] hover:bg-white"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGuide((g) => !g)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              showGuide
                ? 'border-[#3B5BDB]/40 bg-[#3B5BDB]/10 text-[#3B5BDB]'
                : 'border-slate-200 bg-white text-[#64748B]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {showGuide ? 'Hide Box' : 'Show Box'}
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={() => handleDownloadSample('png')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#1E293B] hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Download Image
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={() => handleDownloadSample('pdf')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#1E293B] hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
        </div>

        {/* Save & Next */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50 disabled:opacity-50"
          >
            Save
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B5BDB] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#2F4AC7] disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <>
                Next: Add Recipients
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3-Column Editor Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL: Style & Demo */}
        <aside className="editor-panel xl:col-span-3 saas-card rounded-2xl p-4 sm:p-5 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Type className="w-4 h-4 text-[#3B5BDB]" />
            <h3 className="text-sm font-semibold text-[#172554]">Style &amp; Preview</h3>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
              Demo Name
            </label>
            <input
              type="text"
              value={demoName}
              onChange={(e) => setDemoName(e.target.value)}
              placeholder="Type a name to preview..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-sm text-[#1E293B] focus:bg-white focus:border-[#3B5BDB] focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/15"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {DEMO_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setDemoName(p.value)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    demoName === p.value
                      ? 'bg-[#172554] text-white'
                      : 'bg-[#F8F9FC] text-[#64748B] border border-slate-200 hover:text-[#172554]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              {longestSheetName && (
                <button
                  type="button"
                  onClick={() => setDemoName(longestSheetName)}
                  className="rounded-lg bg-[#F7F0DE] border border-[#D6B56D]/50 px-2.5 py-1 text-[11px] font-semibold text-[#172554] hover:bg-[#efe3c2]"
                >
                  Longest Name
                </button>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Font Style
              </label>
              <button
                type="button"
                onClick={() => setShowFontUpload((s) => !s)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3B5BDB] hover:text-[#172554]"
              >
                <Upload className="w-3 h-3" />
                Add Font
              </button>
            </div>

            <div className="flex items-center gap-1 mb-2.5">
              {FONT_CATEGORY_TABS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFontCategoryFilter(cat.id)}
                  className={`flex-1 rounded-lg py-1 text-[11px] font-semibold transition ${
                    fontCategoryFilter === cat.id
                      ? 'bg-[#172554] text-white'
                      : 'bg-[#F8F9FC] text-[#64748B] hover:text-[#172554]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {showFontUpload && (
              <div className="mb-3 rounded-xl border border-[#3B5BDB]/30 bg-[#3B5BDB]/5 p-3 space-y-2">
                <input
                  type="text"
                  value={customFontLabel}
                  onChange={(e) => setCustomFontLabel(e.target.value)}
                  placeholder="Font Name"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={customFontCategory}
                    onChange={(e) => setCustomFontCategory(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="script">Script</option>
                    <option value="serif">Classic</option>
                    <option value="sans">Modern</option>
                  </select>
                  <label className="flex-1 text-center cursor-pointer rounded-lg bg-[#3B5BDB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2F4AC7]">
                    {uploadingFont ? 'Adding...' : 'Choose Font'}
                    <input
                      type="file"
                      accept=".ttf,.otf,.woff,.woff2"
                      onChange={handleUploadCustomFont}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto pr-1">
              {filteredFonts.map((font) => {
                const active = font.id === selectedFont?.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() =>
                      updateTypographyWithHistory((prev) => ({ ...prev, fontId: font.id }))
                    }
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-[#3B5BDB] bg-[#3B5BDB]/6 ring-1 ring-[#3B5BDB]'
                        : 'border-[#E6EAF2] bg-white hover:border-slate-300 hover:bg-[#F8F9FC]'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p
                        style={{
                          fontFamily: `"${font.family}", sans-serif`,
                          fontWeight: font.weight || 'normal',
                        }}
                        className="text-lg leading-tight text-[#172554] truncate"
                      >
                        {demoName || 'Aarav Sharma'}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        {font.label} · {CATEGORY_DISPLAY_NAMES[font.category] || 'Style'}
                      </p>
                    </div>
                    {active && <Check className="w-4 h-4 text-[#3B5BDB] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              Text Color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="color"
                value={typography.colorHex || '#1E293B'}
                onChange={(e) =>
                  updateTypographyWithHistory((prev) => ({ ...prev, colorHex: e.target.value }))
                }
                className="h-8 w-8 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
              />
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    updateTypographyWithHistory((prev) => ({ ...prev, colorHex: hex }))
                  }
                  style={{ backgroundColor: hex }}
                  className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
                    typography.colorHex?.toLowerCase() === hex.toLowerCase()
                      ? 'ring-2 ring-[#3B5BDB] ring-offset-1 border-slate-400'
                      : 'border-slate-300'
                  }`}
                />
              ))}
            </div>

            <label className="flex items-center justify-between text-xs font-medium text-[#1E293B] cursor-pointer pt-1">
              <span>ALL CAPS Names</span>
              <input
                type="checkbox"
                checked={Boolean(typography.uppercase)}
                onChange={(e) =>
                  updateTypographyWithHistory((prev) => ({ ...prev, uppercase: e.target.checked }))
                }
                className="rounded border-slate-300 text-[#3B5BDB] focus:ring-[#3B5BDB]"
              />
            </label>
          </div>
        </aside>

        {/* CENTER PANEL: Certificate Artboard + Smart Placement */}
        <section className="editor-panel xl:col-span-6 space-y-4">
          <div className="saas-card rounded-2xl p-3 sm:p-4">
            <CertificateStudioCanvas
              template={template}
              placementBox={placementBox}
              typography={typography}
              selectedFont={selectedFont}
              fontLoadVersion={fontLoadVersion}
              demoName={demoName}
              showGuide={showGuide}
              isScanning={reanalyzing || isInitialScanning}
              zoomPercent={zoomPercent}
              onChangePlacement={setPlacementBox}
              onCommitPlacement={(committedBox) => pushSnapshot(committedBox, typography)}
              onLayoutComputed={setLayoutMetrics}
            />
          </div>

          <div className="saas-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div
                className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                  template.aiAnalysis?.usedAi
                    ? 'bg-[#172554] text-[#D6B56D]'
                    : 'bg-[#F7F0DE] text-[#8B6720]'
                }`}
              >
                <Sparkles className="w-5 h-5" />
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#172554]">
                    {template.aiAnalysis?.usedAi ? 'Smart AI Placement' : 'Name Placement'}
                  </span>
                  {template.aiAnalysis?.usedAi && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#3B5BDB]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#3B5BDB] tabular-nums">
                      Match {aiConfidencePct}%
                    </span>
                  )}
                </div>

                {template.aiAnalysis?.usedAi && (
                  <div className="h-1.5 w-full max-w-sm rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${aiConfidencePct}%` }}
                      className="h-full rounded-full bg-[#3B5BDB] transition-all duration-500"
                    />
                  </div>
                )}

                <p className="text-xs text-[#64748B] leading-relaxed">
                  Drag or resize the dashed box on the certificate to fine-tune where names appear.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetToAiBox}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-slate-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Position
              </button>
              <button
                type="button"
                onClick={handleReanalyze}
                disabled={reanalyzing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer"
              >
                {reanalyzing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D6B56D]" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-[#D6B56D]" />
                )}
                Auto-Detect Again
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT PANEL: Size & Alignment */}
        <aside className="editor-panel xl:col-span-3 saas-card rounded-2xl p-4 sm:p-5 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <SlidersHorizontal className="w-4 h-4 text-[#3B5BDB]" />
            <h3 className="text-sm font-semibold text-[#172554]">Size &amp; Alignment</h3>
          </div>

          <div className="rounded-xl border border-[#E6EAF2] bg-[#F8F9FC] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748B]">Auto Text Size</span>
              <span className="rounded-lg bg-[#172554] px-2.5 py-1 text-xs font-bold text-[#D6B56D] tabular-nums">
                {layoutMetrics ? Math.round(layoutMetrics.fontSize) : '—'}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B]">
              Text size shrinks or grows automatically so short and long names always fit inside
              the box.
            </p>
            {layoutMetrics?.overflowWarning && (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Tight fit — try widening the box on the certificate.
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#64748B] mb-2">
              Alignment
            </label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 p-1 bg-[#F8F9FC]">
              {[
                { id: 'left', label: 'Left', Icon: AlignLeft },
                { id: 'center', label: 'Center', Icon: AlignCenter },
                { id: 'right', label: 'Right', Icon: AlignRight },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateBoxWithHistory({ ...placementBox, textAlign: id })}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                    placementBox.textAlign === id
                      ? 'bg-white text-[#3B5BDB] shadow-xs'
                      : 'text-[#64748B] hover:text-[#172554]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-[#1E293B] mb-1.5">
                <span>Max Text Size</span>
                <span className="tabular-nums text-[#64748B]">
                  {typography.maxFontPx ? typography.maxFontPx : 'Auto'}
                </span>
              </div>
              <input
                type="range"
                min="24"
                max="180"
                step="2"
                value={typography.maxFontPx || 120}
                onChange={(e) =>
                  updateTypographyWithHistory((prev) => ({
                    ...prev,
                    maxFontPx: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#3B5BDB]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-medium text-[#1E293B] mb-1.5">
                <span>Letter Gap</span>
                <span className="tabular-nums text-[#64748B]">
                  {Math.round((typography.letterSpacingRatio || 0) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="0.25"
                step="0.01"
                value={typography.letterSpacingRatio || 0}
                onChange={(e) =>
                  updateTypographyWithHistory((prev) => ({
                    ...prev,
                    letterSpacingRatio: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#3B5BDB]"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          {statusMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {statusMsg}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
