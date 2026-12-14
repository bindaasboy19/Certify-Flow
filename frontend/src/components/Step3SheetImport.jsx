import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  FileSpreadsheet,
  Link as LinkIcon,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  AlertTriangle,
  FileCheck2,
} from 'lucide-react';
import { api } from '../services/api.js';
import { SpreadsheetIllustration } from './Illustrations.jsx';

export default function Step3SheetImport({
  sheetState,
  onSheetLoaded,
  onTestLongestName,
  onNext,
}) {
  const fileInputRef = useRef(null);
  const rootRef = useRef(null);
  const [mode, setMode] = useState('file');
  const [sheetUrl, setSheetUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.sheet-enter', {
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

  const handleParsedResponse = (data) => {
    const initialIncluded = {};
    for (const r of data.validation.recipients) {
      if (r.isValid) initialIncluded[r.rowNumber] = true;
    }

    onSheetLoaded({
      sourceType: data.sourceType,
      sourceName: data.sourceName,
      sheetName: data.sheetName,
      headers: data.headers,
      rows: data.rows,
      nameColumn: data.detectedMapping.nameColumn,
      emailColumn: data.detectedMapping.emailColumn,
      validation: data.validation,
      includedMap: initialIncluded,
    });
  };

  const handleUploadFile = async (file) => {
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const data = await api.parseSheetFile(file);
      handleParsedResponse(data);
    } catch (err) {
      setError(err.message || 'Failed to parse spreadsheet.');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchUrl = async (e) => {
    e.preventDefault();
    if (!sheetUrl.trim()) return;
    setError('');
    setLoading(true);
    try {
      const data = await api.parseGoogleSheetUrl(sheetUrl.trim());
      handleParsedResponse(data);
    } catch (err) {
      setError(err.message || 'Failed to load Google Sheet URL.');
    } finally {
      setLoading(false);
    }
  };

  const handleMappingChange = async (nextNameCol, nextEmailCol) => {
    if (!sheetState) return;
    setError('');
    try {
      const { validation } = await api.validateSheetMapping(
        sheetState.rows,
        nextNameCol,
        nextEmailCol
      );
      const nextIncluded = {};
      for (const r of validation.recipients) {
        if (r.isValid) nextIncluded[r.rowNumber] = true;
      }
      onSheetLoaded({
        ...sheetState,
        nameColumn: nextNameCol,
        emailColumn: nextEmailCol,
        validation,
        includedMap: nextIncluded,
      });
    } catch (err) {
      setError(err.message || 'Validation failed.');
    }
  };

  const toggleRow = (rowNumber) => {
    if (!sheetState) return;
    onSheetLoaded({
      ...sheetState,
      includedMap: {
        ...sheetState.includedMap,
        [rowNumber]: !sheetState.includedMap[rowNumber],
      },
    });
  };

  const toggleAllValid = (checked) => {
    if (!sheetState) return;
    const nextMap = {};
    if (checked) {
      for (const r of sheetState.validation.recipients) {
        if (r.isValid) nextMap[r.rowNumber] = true;
      }
    }
    onSheetLoaded({ ...sheetState, includedMap: nextMap });
  };

  const selectedCount = sheetState
    ? sheetState.validation.recipients.filter(
        (r) => r.isValid && sheetState.includedMap[r.rowNumber]
      ).length
    : 0;

  const allValidSelected =
    Boolean(sheetState) &&
    sheetState.validation.summary.validCount > 0 &&
    selectedCount === sheetState.validation.summary.validCount;

  return (
    <div ref={rootRef} className="space-y-6">
      {/* Import Card */}
      <div className="sheet-enter saas-card rounded-2xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#3B5BDB]">
              Step 3 of 4
            </span>
            <h2 className="font-serif-display text-2xl font-semibold text-[#172554] mt-1">
              Add Recipients List
            </h2>
            <p className="text-sm text-[#64748B] mt-1">
              Upload your Excel or CSV file, or paste a Google Sheet link. Names and email IDs are
              read automatically.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-[#F8F9FC] p-1">
            <button
              type="button"
              onClick={() => setMode('file')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                mode === 'file'
                  ? 'bg-[#172554] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#172554]'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel / CSV File
            </button>
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                mode === 'url'
                  ? 'bg-[#172554] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#172554]'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              Google Sheet Link
            </button>
          </div>
        </div>

        {mode === 'file' ? (
          <div
            onClick={() => !loading && fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleUploadFile(e.dataTransfer.files?.[0]);
            }}
            className={`group flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-9 text-center cursor-pointer transition-all ${
              dragOver
                ? 'border-[#3B5BDB] bg-[#3B5BDB]/5'
                : 'border-slate-300 bg-[#F8F9FC] hover:border-[#3B5BDB] hover:bg-[#3B5BDB]/[0.03]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => handleUploadFile(e.target.files?.[0])}
              className="hidden"
            />
            {loading ? (
              <Loader2 className="w-9 h-9 text-[#3B5BDB] animate-spin mb-3" />
            ) : (
              <div className="transition-transform duration-300 group-hover:-translate-y-1">
                <SpreadsheetIllustration className="w-24 h-20 mx-auto mb-2" />
              </div>
            )}
            <p className="text-sm font-semibold text-[#172554]">
              {loading
                ? 'Reading names & email IDs...'
                : 'Drop your Excel or CSV file here (or click to browse)'}
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              In Google Sheets: File → Download → Microsoft Excel (.xlsx) or Comma Separated (.csv)
            </p>
          </div>
        ) : (
          <form onSubmit={handleFetchUrl} className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              required
              value={sheetUrl}
              onChange={(e) => setSheetUrl(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="flex-1 rounded-xl border border-slate-200 bg-[#F8F9FC] px-4 py-2.5 text-sm focus:bg-white focus:border-[#3B5BDB] focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/15"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#172554] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Load Google Sheet'}
            </button>
          </form>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
      </div>

      {/* Parsed Data Mapping, Validation Warnings & Table */}
      {sheetState && (
        <div className="sheet-enter saas-card rounded-2xl p-6 space-y-5">
          {/* File Information & Summary Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center pb-5 border-b border-slate-100">
            <div className="lg:col-span-5 flex items-center gap-3.5 rounded-xl border border-[#E6EAF2] bg-[#F8F9FC] p-3.5">
              <div className="h-10 w-10 rounded-xl bg-[#172554] text-[#D6B56D] flex items-center justify-center shrink-0">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#172554] truncate">
                  {sheetState.sourceName || 'Spreadsheet'}
                </p>
                <p className="text-xs text-[#64748B]">
                  {sheetState.validation.summary.totalRows} entries found
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-wrap items-center justify-start lg:justify-end gap-2.5 text-xs">
              <span className="rounded-full bg-[#F8F9FC] border border-slate-200 px-3 py-1.5 font-semibold text-[#172554] tabular-nums">
                Total: {sheetState.validation.summary.totalRows}
              </span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 font-semibold text-emerald-700 tabular-nums">
                Ready: {sheetState.validation.summary.validCount}
              </span>
              {sheetState.validation.summary.duplicateCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-3 py-1.5 font-semibold text-amber-800 tabular-nums">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Duplicates: {sheetState.validation.summary.duplicateCount}
                </span>
              )}
              {sheetState.validation.summary.invalidCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-3 py-1.5 font-semibold text-rose-700 tabular-nums">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Invalid: {sheetState.validation.summary.invalidCount}
                </span>
              )}
              {sheetState.validation.summary.longestName && (
                <button
                  type="button"
                  onClick={() => onTestLongestName(sheetState.validation.summary.longestName)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F0DE] border border-[#D6B56D]/60 px-3 py-1.5 font-semibold text-[#172554] hover:bg-[#efe2c0] transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#9A7424]" />
                  Preview Longest: &ldquo;{sheetState.validation.summary.longestName}&rdquo;
                </button>
              )}
            </div>
          </div>

          {/* Column Mapping Interface */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
                  Recipient Name Column
                </label>
                <select
                  value={sheetState.nameColumn}
                  onChange={(e) => handleMappingChange(e.target.value, sheetState.emailColumn)}
                  className="rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2 text-sm font-medium text-[#172554]"
                >
                  {sheetState.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
                  Email ID Column
                </label>
                <select
                  value={sheetState.emailColumn}
                  onChange={(e) => handleMappingChange(sheetState.nameColumn, e.target.value)}
                  className="rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2 text-sm font-medium text-[#172554]"
                >
                  {sheetState.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => toggleAllValid(!allValidSelected)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#172554] hover:bg-[#F8F9FC]"
            >
              {allValidSelected ? 'Deselect All Valid' : 'Select All Valid'}
            </button>
          </div>

          {/* Table Preview */}
          <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-xl border border-[#E6EAF2]">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-[#F8F9FC] border-b border-[#E6EAF2] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-3 w-12">Send</th>
                  <th className="px-4 py-3 w-16">#</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email ID</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {sheetState.validation.recipients.map((rec) => (
                  <tr
                    key={rec.rowNumber}
                    className={!rec.isValid ? 'bg-rose-50/40' : 'hover:bg-[#F8F9FC]/70'}
                  >
                    <td className="px-4 py-2.5">
                      <input
                        type="checkbox"
                        disabled={!rec.isValid}
                        checked={Boolean(rec.isValid && sheetState.includedMap[rec.rowNumber])}
                        onChange={() => toggleRow(rec.rowNumber)}
                        className="rounded border-slate-300 text-[#3B5BDB] focus:ring-[#3B5BDB] disabled:opacity-40"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#64748B] tabular-nums">
                      #{rec.rowNumber}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#172554]">
                      {rec.name || <span className="italic text-slate-400">(blank)</span>}
                    </td>
                    <td className="px-4 py-2.5 text-[#1E293B]">
                      {rec.email || <span className="italic text-slate-400">(blank)</span>}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      {rec.isValid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Ready
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-rose-700 font-semibold">
                          <AlertCircle className="w-3.5 h-3.5" />
                          {rec.issues.join(', ')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-sm text-[#64748B]">
              <strong className="text-[#172554] tabular-nums">{selectedCount}</strong> recipient
              {selectedCount === 1 ? '' : 's'} queued for personalized certificate generation &amp;
              dispatch.
            </p>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={onNext}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B5BDB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#2F4AC7] disabled:opacity-50 cursor-pointer"
            >
              Continue to Email Campaign
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
