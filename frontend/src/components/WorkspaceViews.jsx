import { useState } from 'react';
import {
  Award,
  Sparkles,
  PlusCircle,
  Search,
  ArrowUpRight,
  Mail,
  Upload,
  CheckCircle2,
  Users,
  FileSpreadsheet,
} from 'lucide-react';
import { EmptyStateIllustration } from './Illustrations.jsx';
import { api, getTemplateImageUrl } from '../services/api.js';

function formatStatusLabel(status) {
  switch (status) {
    case 'completed':
      return 'Completed';
    case 'completed_with_errors':
      return 'Partially Sent';
    case 'failed':
      return 'Failed';
    case 'sending':
      return 'Sending';
    default:
      return 'Starting';
  }
}

export function ProjectsView({ campaigns = [], onInspectCampaign, onStartProject }) {
  const [query, setQuery] = useState('');
  const filtered = campaigns.filter(
    (c) =>
      c.title?.toLowerCase().includes(query.toLowerCase()) ||
      c.senderName?.toLowerCase().includes(query.toLowerCase()) ||
      c.senderEmail?.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="saas-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#172554]">My Projects</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Your past and active certificate batches
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="rounded-xl border border-slate-200 bg-[#F8F9FC] pl-9 pr-3 py-2 text-xs focus:bg-white focus:border-[#3B5BDB] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onStartProject}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B5BDB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F4AC7]"
          >
            <PlusCircle className="w-4 h-4" />
            Create Project
          </button>
        </div>
      </div>

      {!filtered.length ? (
        <div className="saas-card rounded-2xl p-12 text-center">
          <EmptyStateIllustration className="w-28 h-24 mx-auto mb-2" />
          <p className="text-base font-semibold text-[#172554]">
            {campaigns.length ? 'No matching projects found' : 'No projects yet'}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Create a project to upload a certificate and send it to your list.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((camp) => {
            const total = camp.stats?.total || 0;
            const sent = camp.stats?.sent || 0;
            const pct = total > 0 ? Math.round((sent / total) * 100) : 0;

            return (
              <div
                key={camp._id}
                className="saas-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#3B5BDB]/50 transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#172554] line-clamp-1">
                      {camp.title}
                    </h3>
                    <span className="rounded-md bg-[#F8F9FC] border border-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-[#172554]">
                      {camp.outputFormat}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-1 truncate">
                    Sent by: {camp.senderName || 'Certify'}
                    {camp.senderEmail ? ` (${camp.senderEmail})` : ''}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold tabular-nums">
                    <span className="text-[#64748B]">{formatStatusBadge(camp.status)}</span>
                    <span className="text-[#172554]">
                      {sent}/{total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-[#3B5BDB]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectCampaign(camp._id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8F9FC] py-2 text-xs font-semibold text-[#172554] hover:bg-[#3B5BDB] hover:text-white hover:border-[#3B5BDB] transition"
                >
                  View Details
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TemplatesView({ templates = [], onOpenTemplate, onUploadNew }) {
  return (
    <div className="space-y-5">
      <div className="saas-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#172554]">
            Certificate Templates
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Your saved certificate designs ready to reuse anytime
          </p>
        </div>
        <button
          type="button"
          onClick={onUploadNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
        >
          <PlusCircle className="w-4 h-4 text-[#D6B56D]" />
          Upload Template
        </button>
      </div>

      {!templates.length ? (
        <div className="saas-card rounded-2xl p-12 text-center">
          <EmptyStateIllustration className="w-28 h-24 mx-auto mb-2" />
          <p className="text-base font-semibold text-[#172554]">No templates saved yet</p>
          <p className="text-xs text-[#64748B] mt-1">
            Upload your first blank certificate to save and reuse it.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {templates.map((tpl) => (
            <div
              key={tpl._id}
              className="saas-card rounded-2xl overflow-hidden flex flex-col hover:border-[#3B5BDB]/50 transition group"
            >
              <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden border-b border-[#E6EAF2]">
                <img
                  src={getTemplateImageUrl(tpl._id)}
                  alt={tpl.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
                {tpl.aiAnalysis?.usedAi && (
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#172554] px-2.5 py-1 text-[10px] font-semibold text-[#D6B56D] shadow-xs">
                    <Sparkles className="w-3 h-3" />
                    Smart Placed
                  </span>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#172554] truncate">{tpl.title}</h3>
                  <p className="text-xs text-[#64748B] mt-1">
                    {tpl.createdAt
                      ? `Added ${new Date(tpl.createdAt).toLocaleDateString()}`
                      : 'Ready to use'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTemplate(tpl)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B5BDB] py-2 text-xs font-semibold text-white hover:bg-[#2F4AC7]"
                >
                  <Award className="w-3.5 h-3.5" />
                  Use Template
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function RecipientsView({
  sheetState,
  campaigns = [],
  onImportSheet,
  onInspectCampaign,
}) {
  return (
    <div className="space-y-5">
      <div className="saas-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#172554]">Recipients</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Active recipient sheet &amp; past event lists
          </p>
        </div>
        <button
          type="button"
          onClick={onImportSheet}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B5BDB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F4AC7]"
        >
          <FileSpreadsheet className="w-4 h-4" />
          {sheetState ? 'Edit Current List' : 'Upload Sheet'}
        </button>
      </div>

      {sheetState ? (
        <div className="saas-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[#172554]">
              Current List: {sheetState.sourceName} ({sheetState.validation.summary.validCount} ready)
            </p>
            <button
              type="button"
              onClick={onImportSheet}
              className="text-xs font-semibold text-[#3B5BDB] hover:underline"
            >
              Update List
            </button>
          </div>
          <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-xl border border-[#E6EAF2]">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-[#F8F9FC] border-b border-[#E6EAF2] text-[11px] font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Email ID</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sheetState.validation.recipients.map((r) => (
                  <tr key={r.rowNumber}>
                    <td className="px-4 py-2 text-xs text-[#64748B] tabular-nums">#{r.rowNumber}</td>
                    <td className="px-4 py-2 font-medium text-[#172554]">{r.name || '—'}</td>
                    <td className="px-4 py-2 text-[#1E293B]">{r.email || '—'}</td>
                    <td className="px-4 py-2 text-xs">
                      {r.isValid ? (
                        <span className="text-emerald-700 font-semibold">Ready</span>
                      ) : (
                        <span className="text-rose-600 font-semibold">{r.issues.join(', ')}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="saas-card rounded-2xl p-10 text-center">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#172554]">No recipient sheet loaded yet</p>
          <p className="text-xs text-[#64748B] mt-1">
            Upload a sheet to review names and email IDs before sending certificates.
          </p>
        </div>
      )}

      {campaigns.length > 0 && (
        <div className="saas-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#172554]">Past Recipient Lists</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {campaigns.slice(0, 6).map((c) => (
              <button
                key={c._id}
                type="button"
                onClick={() => onInspectCampaign(c._id)}
                className="flex items-center justify-between rounded-xl border border-[#E6EAF2] bg-[#F8F9FC] p-3 text-left hover:border-[#3B5BDB]"
              >
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-semibold text-[#172554] truncate">{c.title}</p>
                  <p className="text-[11px] text-[#64748B] tabular-nums mt-0.5">
                    {c.stats?.total || 0} people · {c.stats?.sent || 0} sent
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#3B5BDB] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const CATEGORY_LABELS = {
  script: 'Script',
  serif: 'Classic',
  sans: 'Modern',
};

export function SettingsView({ health, fonts = [], onFontsUpdated }) {
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState('script');
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleFontUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setMsg('');
    setUploading(true);
    try {
      const res = await api.uploadCustomFont(file, label, category);
      onFontsUpdated(res.fonts);
      setLabel('');
      setMsg(`Font "${res.font.label}" added and ready to use.`);
    } catch (error) {
      setErr(error.message || 'Could not upload font.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="saas-card rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#172554]">Settings</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            App status and custom certificate fonts
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl border border-[#E6EAF2] bg-[#F8F9FC] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[#172554]">
              <CheckCircle2 className="w-4 h-4 text-[#3B5BDB]" />
              Storage Status
            </div>
            <p className="text-[#64748B]">
              <strong
                className={health?.db?.readyState === 1 ? 'text-emerald-700' : 'text-rose-600'}
              >
                {health?.db?.readyState === 1 ? 'Ready & Connected' : 'Offline'}
              </strong>
            </p>
          </div>

          <div className="rounded-xl border border-[#E6EAF2] bg-[#F8F9FC] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[#172554]">
              <Sparkles className="w-4 h-4 text-[#3B5BDB]" />
              Smart AI Placement
            </div>
            <p className="text-[#64748B]">
              <strong className={health?.aiConfigured ? 'text-emerald-700' : 'text-amber-700'}>
                {health?.aiConfigured ? 'Active' : 'Standard Mode'}
              </strong>
            </p>
          </div>

          <div className="rounded-xl border border-[#E6EAF2] bg-[#F8F9FC] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[#172554]">
              <Mail className="w-4 h-4 text-[#3B5BDB]" />
              Email Delivery
            </div>
            <p className="text-[#64748B]">
              <strong
                className={health?.mail?.smtpConfigured ? 'text-emerald-700' : 'text-amber-700'}
              >
                {health?.mail?.smtpConfigured ? 'Live Email Ready' : 'Test Mode'}
              </strong>
            </p>
          </div>
        </div>
      </div>

      <div className="saas-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#172554]">Certificate Fonts</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              {fonts.length} font styles available in your editor
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Font Name"
              className="rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-1.5 text-xs"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F8F9FC] px-2.5 py-1.5 text-xs"
            >
              <option value="script">Script</option>
              <option value="serif">Classic</option>
              <option value="sans">Modern</option>
            </select>
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#D6B56D]" />
              {uploading ? 'Adding...' : 'Add Custom Font'}
              <input
                type="file"
                accept=".ttf,.otf,.woff,.woff2"
                onChange={handleFontUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {err}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {fonts.map((f) => (
            <div
              key={f.id}
              className="rounded-xl border border-[#E6EAF2] bg-[#F8F9FC] p-3.5 flex items-center justify-between"
            >
              <div className="min-w-0 pr-2">
                <p
                  style={{ fontFamily: `"${f.family}", sans-serif`, fontWeight: f.weight || 'normal' }}
                  className="text-lg text-[#172554] truncate"
                >
                  {f.label}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  {CATEGORY_LABELS[f.category] || 'Style'}
                </p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
