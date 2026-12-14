import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Sparkles,
  FileImage,
  FileText,
  Loader2,
  Clock,
  CheckCircle2,
  RefreshCw,
  Trash2,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { api, getTemplateImageUrl } from '../services/api.js';
import { UploadDropIllustration } from './Illustrations.jsx';

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Step1UploadCertificate({
  recentTemplates,
  aiStatus,
  onTemplateReady,
}) {
  const fileInputRef = useRef(null);
  const rootRef = useRef(null);
  const [title, setTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.upload-enter', {
        y: 14,
        opacity: 0,
        duration: 0.4,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return;
    }
    if (selectedFile.type.startsWith('image/')) {
      const objUrl = URL.createObjectURL(selectedFile);
      setPreviewUrl(objUrl);
      return () => URL.revokeObjectURL(objUrl);
    }
    setPreviewUrl('');
  }, [selectedFile]);

  const handleSelectFile = (file) => {
    if (!file) return;
    setError('');
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleStartUpload = async () => {
    if (!selectedFile) return;
    setError('');
    setUploading(true);
    setUploadStage(25);

    const progressTimer = setInterval(() => {
      setUploadStage((prev) => (prev < 88 ? prev + 9 : prev));
    }, 350);

    try {
      const data = await api.uploadTemplate(selectedFile, title.trim() || undefined);
      setUploadStage(100);
      onTemplateReady(data.template, data.fonts, true);
    } catch (err) {
      setError(err.message || 'Upload failed.');
      setUploadStage(0);
    } finally {
      clearInterval(progressTimer);
      setUploading(false);
    }
  };

  return (
    <div ref={rootRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="upload-enter lg:col-span-8 saas-card rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#3B5BDB]">
              Step 1 of 4
            </span>
            <h2 className="font-serif-display text-2xl font-semibold text-[#172554] mt-1">
              Upload Your Blank Certificate
            </h2>
            <p className="text-sm text-[#64748B] mt-1">
              Add your certificate design below. AI will automatically find the blank space where
              each recipient&apos;s name belongs.
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shrink-0 border ${
              aiStatus?.aiConfigured
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-[#F7F0DE] text-[#8B6720] border-[#D6B56D]/50'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {aiStatus?.aiConfigured ? 'Smart AI Ready' : 'Auto Placement'}
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
            Event or Certificate Name
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Annual Tech Summit Certificate 2026"
            className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-4 py-2.5 text-sm text-[#1E293B] focus:bg-white focus:border-[#3B5BDB] focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/15 transition"
          />
        </div>

        {!selectedFile ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleSelectFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 sm:p-12 text-center cursor-pointer transition-all duration-200 ${
              dragOver
                ? 'border-[#3B5BDB] bg-[#3B5BDB]/5 scale-[1.005]'
                : 'border-slate-300 bg-[#F8F9FC] hover:border-[#3B5BDB] hover:bg-[#3B5BDB]/[0.03]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
              onChange={(e) => handleSelectFile(e.target.files?.[0])}
              className="hidden"
            />

            <div className="transition-transform duration-300 group-hover:-translate-y-1.5">
              <UploadDropIllustration className="w-28 h-24 mx-auto mb-3" />
            </div>

            <p className="text-base font-semibold text-[#172554]">
              Drag &amp; drop your certificate here, or{' '}
              <span className="text-[#3B5BDB] underline underline-offset-2">browse files</span>
            </p>
            <p className="text-xs text-[#64748B] mt-1.5">
              Works with any certificate image or PDF file
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 mt-5">
              {['PNG', 'JPG', 'PDF'].map((fmt) => (
                <span
                  key={fmt}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#64748B] shadow-2xs"
                >
                  {fmt}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E6EAF2] bg-[#F8F9FC] p-5 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
              onChange={(e) => handleSelectFile(e.target.files?.[0])}
              className="hidden"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Selected certificate preview"
                    className="w-28 h-20 object-cover rounded-xl border border-slate-200 bg-white shadow-xs shrink-0"
                  />
                ) : (
                  <div className="w-28 h-20 rounded-xl border border-slate-200 bg-white flex flex-col items-center justify-center text-[#172554] shrink-0">
                    <FileText className="w-7 h-7 text-[#3B5BDB]" />
                    <span className="text-[10px] font-bold uppercase mt-1">PDF</span>
                  </div>
                )}

                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#172554] truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">
                    {formatBytes(selectedFile.size)} · Ready to continue
                  </p>
                  <div className="flex items-center gap-2 mt-2.5">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#1E293B] hover:bg-slate-50 disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Replace
                    </button>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={handleRemoveFile}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={uploading}
                onClick={handleStartUpload}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#172554] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#1E3A8A] disabled:opacity-60 transition cursor-pointer shrink-0"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#D6B56D]" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#D6B56D]" />
                    Continue &amp; Find Name Spot
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>

            {uploading && (
              <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                <div className="flex items-center justify-between text-xs font-medium text-[#172554]">
                  <span>
                    {uploadStage < 55
                      ? 'Preparing your certificate...'
                      : 'Finding the best spot for the name...'}
                  </span>
                  <span className="tabular-nums">{uploadStage}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    style={{ width: `${uploadStage}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-[#172554] via-[#3B5BDB] to-[#D6B56D] transition-all duration-300"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-[#64748B] pt-1">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Your original design stays intact — only each person&apos;s name is added neatly.</span>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
      </div>

      {/* Recent Templates Quick Access */}
      <div className="upload-enter lg:col-span-4 saas-card rounded-2xl p-6 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#3B5BDB]" />
            <h3 className="text-sm font-semibold text-[#172554]">Recent Templates</h3>
          </div>
          {recentTemplates?.length > 0 && (
            <span className="rounded-full bg-[#F8F9FC] border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-[#64748B] tabular-nums">
              {recentTemplates.length}
            </span>
          )}
        </div>

        {!recentTemplates?.length ? (
          <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] p-6 text-center text-xs text-[#64748B]">
            <FileImage className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            Templates you upload will be saved here so you can reuse them anytime.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[410px] overflow-y-auto pr-1">
            {recentTemplates.map((tpl) => (
              <button
                key={tpl._id}
                type="button"
                onClick={() => onTemplateReady(tpl, undefined, false)}
                className="w-full flex items-center gap-3 rounded-xl border border-[#E6EAF2] bg-white p-2.5 text-left hover:border-[#3B5BDB] hover:bg-[#F8F9FC] transition group"
              >
                <img
                  src={getTemplateImageUrl(tpl._id)}
                  alt={tpl.title}
                  className="w-16 h-12 object-cover rounded-lg border border-slate-200 bg-slate-100 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#172554] truncate group-hover:text-[#3B5BDB]">
                    {tpl.title}
                  </p>
                  <p className="text-[11px] text-[#64748B] flex items-center gap-1.5 mt-0.5">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>Ready to use</span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
