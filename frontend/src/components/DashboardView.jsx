import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  PlusCircle,
  Award,
  Send,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Clock,
  BarChart3,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { EmptyStateIllustration, HeroCertificateIllustration } from './Illustrations.jsx';

function ProgressRing({ percent = 0, size = 54, stroke = 5, color = '#3B5BDB' }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-[11px] font-bold text-[#172554] tabular-nums">{clamped}%</span>
    </div>
  );
}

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

export default function DashboardView({
  templates = [],
  campaigns = [],
  onStartProject,
  onOpenTemplate,
  onInspectCampaign,
  onNavigate,
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.dash-stagger', {
        y: 16,
        opacity: 0,
        duration: 0.45,
        stagger: 0.06,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const totalGenerated = campaigns.reduce((acc, c) => acc + (c.stats?.sent || 0), 0);
  const totalEmailsAttempted = campaigns.reduce((acc, c) => acc + (c.stats?.total || 0), 0);
  const totalSuccessful = totalGenerated;
  const totalFailed = campaigns.reduce((acc, c) => acc + (c.stats?.failed || 0), 0);
  const deliveryRate =
    totalEmailsAttempted > 0 ? Math.round((totalSuccessful / totalEmailsAttempted) * 100) : 0;

  const activityEvents = [
    ...campaigns.map((c) => ({
      id: `camp-${c._id}`,
      type: 'campaign',
      title: c.title,
      subtitle: `${c.stats?.sent || 0} of ${c.stats?.total || 0} sent · ${formatStatusLabel(c.status)}`,
      timestamp: c.completedAt || c.createdAt,
      status: c.status,
      onClick: () => onInspectCampaign(c._id),
    })),
    ...templates.map((t) => ({
      id: `tpl-${t._id}`,
      type: 'template',
      title: `Template "${t.title}" saved`,
      subtitle: t.aiAnalysis?.usedAi ? 'Smart AI placed name' : 'Ready to edit',
      timestamp: t.createdAt,
      status: 'template',
      onClick: () => onOpenTemplate(t),
    })),
  ]
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
    .slice(0, 6);

  return (
    <div ref={rootRef} className="space-y-6">
      {/* Hero Welcome Banner */}
      <section className="dash-stagger geometric-navy-backdrop relative overflow-hidden rounded-2xl p-6 sm:p-8 text-white shadow-md">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6B56D]/40 bg-white/10 px-3 py-1 text-xs font-medium text-[#D6B56D]">
              <Sparkles className="w-3.5 h-3.5" />
              Smart Certificate Studio
            </span>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Design, Personalize &amp; Send Certificates in Minutes
            </h2>
            <p className="text-sm text-slate-200/90 leading-relaxed max-w-xl">
              Upload your certificate template, let AI place the recipient name automatically, test
              with a live preview, and email every person from your sheet with a final summary
              report.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onStartProject}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D6B56D] px-4 py-2.5 text-sm font-semibold text-[#172554] shadow-sm hover:bg-[#e1c483] transition cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Create New Project
              </button>
              <button
                type="button"
                onClick={() => onNavigate('templates')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/15 transition cursor-pointer"
              >
                <Award className="w-4 h-4 text-[#D6B56D]" />
                Saved Templates ({templates.length})
              </button>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 transition cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
                Analytics
              </button>
            </div>
          </div>

          <div className="hidden md:flex shrink-0 items-center justify-center">
            <HeroCertificateIllustration className="w-60 h-44 drop-shadow-xl" />
          </div>
        </div>
      </section>

      {/* KPI Metrics Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="dash-stagger saas-card rounded-2xl p-5 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition-transform">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Certificates Sent
            </p>
            <p className="mt-2 text-3xl font-bold text-[#172554] tabular-nums">{totalGenerated}</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Across {templates.length} saved template{templates.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="h-12 w-12 rounded-2xl bg-[#3B5BDB]/10 text-[#3B5BDB] flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
        </div>

        <div className="dash-stagger saas-card rounded-2xl p-5 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition-transform">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Total Recipients
            </p>
            <p className="mt-2 text-3xl font-bold text-[#172554] tabular-nums">
              {totalEmailsAttempted}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Across {campaigns.length} campaign{campaigns.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="h-12 w-12 rounded-2xl bg-[#F7F0DE] text-[#9A7424] flex items-center justify-center shrink-0">
            <Send className="w-6 h-6" />
          </div>
        </div>

        <div className="dash-stagger saas-card rounded-2xl p-5 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition-transform">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Delivered Cleanly
            </p>
            <p className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">
              {totalSuccessful}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">Received in inbox</p>
          </div>
          <ProgressRing percent={deliveryRate} color="#10B981" />
        </div>

        <div className="dash-stagger saas-card rounded-2xl p-5 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition-transform">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Failed Emails
            </p>
            <p
              className={`mt-2 text-3xl font-bold tabular-nums ${
                totalFailed > 0 ? 'text-rose-600' : 'text-[#172554]'
              }`}
            >
              {totalFailed}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {totalFailed > 0 ? 'Open project to retry' : 'No delivery issues'}
            </p>
          </div>
          <div
            className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${
              totalFailed > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            {totalFailed > 0 ? (
              <AlertCircle className="w-6 h-6" />
            ) : (
              <CheckCircle2 className="w-6 h-6" />
            )}
          </div>
        </div>
      </section>

      {/* Recent Projects & Activity Timeline */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="dash-stagger lg:col-span-7 saas-card rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-base font-semibold text-[#172554]">Recent Projects</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Your latest certificate sends
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B5BDB] hover:text-[#172554]"
            >
              View All
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {!campaigns.length ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] p-8 text-center">
              <EmptyStateIllustration className="w-28 h-24 mb-2" />
              <p className="text-sm font-semibold text-[#172554]">No certificates sent yet</p>
              <p className="text-xs text-[#64748B] mt-1 max-w-xs">
                Upload a certificate design, preview with a sample name, and send to your list.
              </p>
              <button
                type="button"
                onClick={onStartProject}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#3B5BDB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F4AC7]"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Start First Project
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.slice(0, 5).map((camp) => {
                const total = camp.stats?.total || 0;
                const sent = camp.stats?.sent || 0;
                const pct = total > 0 ? Math.round((sent / total) * 100) : 0;

                return (
                  <button
                    key={camp._id}
                    type="button"
                    onClick={() => onInspectCampaign(camp._id)}
                    className="w-full text-left rounded-xl border border-[#E6EAF2] bg-white p-4 hover:border-[#3B5BDB]/50 hover:bg-[#F8F9FC] transition group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-[#172554] truncate group-hover:text-[#3B5BDB]">
                            {camp.title}
                          </p>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                            {camp.outputFormat}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-1 truncate">
                          Sent by: {camp.senderName || 'Certify'}
                          {camp.senderEmail ? ` (${camp.senderEmail})` : ''}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          camp.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : camp.status === 'failed'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : camp.status === 'completed_with_errors'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-blue-50 text-[#3B5BDB] border border-blue-200'
                        }`}
                      >
                        {formatStatusLabel(camp.status)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full rounded-full bg-[#3B5BDB] transition-all"
                        />
                      </div>
                      <span className="text-xs font-semibold text-[#1E293B] tabular-nums">
                        {sent}/{total}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="dash-stagger lg:col-span-5 saas-card rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-semibold text-[#172554]">Recent Activity</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Latest templates and sent batches
              </p>
            </div>
            <Clock className="w-4 h-4 text-[#64748B]" />
          </div>

          {!activityEvents.length ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] p-6 text-center text-xs text-[#64748B]">
              <FileSpreadsheet className="w-8 h-8 text-slate-300 mb-2" />
              Your recent activity will appear here as you create and send certificates.
            </div>
          ) : (
            <ol className="relative border-l border-slate-200 ml-2.5 space-y-4">
              {activityEvents.map((ev) => (
                <li key={ev.id} className="pl-5 relative">
                  <span
                    className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${
                      ev.type === 'template'
                        ? 'bg-[#D6B56D]'
                        : ev.status === 'completed'
                          ? 'bg-emerald-500'
                          : ev.status === 'failed'
                            ? 'bg-rose-500'
                            : 'bg-[#3B5BDB]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={ev.onClick}
                    className="w-full text-left group"
                  >
                    <p className="text-sm font-semibold text-[#1E293B] group-hover:text-[#3B5BDB] truncate">
                      {ev.title}
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5">{ev.subtitle}</p>
                    {ev.timestamp && (
                      <p className="text-[11px] text-slate-400 mt-1">
                        {new Date(ev.timestamp).toLocaleString()}
                      </p>
                    )}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}
