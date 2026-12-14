import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  BarChart3,
  CheckCircle2,
  FileText,
  ArrowUpRight,
  PlusCircle,
} from 'lucide-react';
import { EmptyStateIllustration } from './Illustrations.jsx';

function DonutChart({ sent = 0, failed = 0, pending = 0 }) {
  const total = sent + failed + pending;
  const size = 176;
  const stroke = 20;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  const sentLen = total > 0 ? (sent / total) * c : 0;
  const failedLen = total > 0 ? (failed / total) * c : 0;
  const pendingLen = total > 0 ? (pending / total) * c : 0;

  const successRate = total > 0 ? Math.round((sent / total) * 100) : 0;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E2E8F0" strokeWidth={stroke} />
        {sentLen > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#10B981"
            strokeWidth={stroke}
            strokeDasharray={`${sentLen} ${c}`}
            strokeDashoffset={0}
          />
        )}
        {failedLen > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#EF4444"
            strokeWidth={stroke}
            strokeDasharray={`${failedLen} ${c}`}
            strokeDashoffset={-sentLen}
          />
        )}
        {pendingLen > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#D6B56D"
            strokeWidth={stroke}
            strokeDasharray={`${pendingLen} ${c}`}
            strokeDashoffset={-(sentLen + failedLen)}
          />
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-bold text-[#172554] tabular-nums">{successRate}%</span>
        <span className="text-[11px] font-medium text-[#64748B]">Delivered</span>
      </div>
    </div>
  );
}

export default function AnalyticsView({
  campaigns = [],
  templates = [],
  onInspectCampaign,
  onStartProject,
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.analytics-enter', {
        y: 14,
        opacity: 0,
        duration: 0.4,
        stagger: 0.07,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const totalSent = campaigns.reduce((acc, c) => acc + (c.stats?.sent || 0), 0);
  const totalFailed = campaigns.reduce((acc, c) => acc + (c.stats?.failed || 0), 0);
  const totalPending = campaigns.reduce(
    (acc, c) => acc + (c.stats?.pending || 0) + (c.stats?.processing || 0),
    0
  );
  const totalQueued = campaigns.reduce((acc, c) => acc + (c.stats?.total || 0), 0);
  const reportsSent = campaigns.filter((c) => c.reportStatus?.status === 'sent').length;

  const maxCampaignTotal = Math.max(1, ...campaigns.map((c) => c.stats?.total || 0));

  if (!campaigns.length) {
    return (
      <div ref={rootRef} className="analytics-enter saas-card rounded-2xl p-12 text-center">
        <EmptyStateIllustration className="w-32 h-24 mx-auto mb-3" />
        <h2 className="font-serif-display text-2xl font-semibold text-[#172554]">
          No Analytics Yet
        </h2>
        <p className="text-sm text-[#64748B] mt-1.5 max-w-md mx-auto">
          Once you send your first batch of certificates, delivery stats and charts will appear
          here automatically.
        </p>
        <button
          type="button"
          onClick={onStartProject}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#3B5BDB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F4AC7]"
        >
          <PlusCircle className="w-4 h-4" />
          Create First Project
        </button>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="space-y-6">
      <div className="analytics-enter grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="saas-card rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              Total Certificates Sent
            </p>
            <p className="text-3xl font-bold text-[#172554] tabular-nums mt-1">{totalSent}</p>
            <p className="text-xs text-[#64748B] mt-1">Out of {totalQueued} total recipients</p>
          </div>
          <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="saas-card rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              Batches &amp; Templates
            </p>
            <p className="text-3xl font-bold text-[#172554] tabular-nums mt-1">
              {campaigns.length}
            </p>
            <p className="text-xs text-[#64748B] mt-1">{templates.length} saved certificate designs</p>
          </div>
          <div className="h-11 w-11 rounded-xl bg-[#3B5BDB]/10 text-[#3B5BDB] flex items-center justify-center">
            <BarChart3 className="w-6 h-6" />
          </div>
        </div>

        <div className="saas-card rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              Summary Reports Sent
            </p>
            <p className="text-3xl font-bold text-[#172554] tabular-nums mt-1">{reportsSent}</p>
            <p className="text-xs text-[#64748B] mt-1">Emailed to organizers</p>
          </div>
          <div className="h-11 w-11 rounded-xl bg-[#F7F0DE] text-[#9A7424] flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="analytics-enter lg:col-span-5 saas-card rounded-2xl p-6 flex flex-col items-center justify-between">
          <div className="w-full text-left mb-4">
            <h3 className="text-base font-semibold text-[#172554]">Delivery Overview</h3>
            <p className="text-xs text-[#64748B]">Across all certificate sends</p>
          </div>

          <DonutChart sent={totalSent} failed={totalFailed} pending={totalPending} />

          <div className="w-full grid grid-cols-3 gap-2 pt-5 mt-5 border-t border-slate-100 text-xs">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Sent
              </span>
              <p className="font-bold text-[#172554] tabular-nums mt-0.5">{totalSent}</p>
            </div>
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Failed
              </span>
              <p className="font-bold text-[#172554] tabular-nums mt-0.5">{totalFailed}</p>
            </div>
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D6B56D]" />
                Sending
              </span>
              <p className="font-bold text-[#172554] tabular-nums mt-0.5">{totalPending}</p>
            </div>
          </div>
        </div>

        <div className="analytics-enter lg:col-span-7 saas-card rounded-2xl p-6">
          <div className="mb-5">
            <h3 className="text-base font-semibold text-[#172554]">Recent Batches</h3>
            <p className="text-xs text-[#64748B]">Delivered vs failed per event</p>
          </div>

          <div className="space-y-4">
            {campaigns.slice(0, 6).map((c) => {
              const total = c.stats?.total || 0;
              const sent = c.stats?.sent || 0;
              const failed = c.stats?.failed || 0;
              const sentW = (sent / maxCampaignTotal) * 100;
              const failW = (failed / maxCampaignTotal) * 100;

              return (
                <div key={c._id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => onInspectCampaign(c._id)}
                      className="font-semibold text-[#172554] hover:text-[#3B5BDB] truncate max-w-[70%] text-left"
                    >
                      {c.title}
                    </button>
                    <span className="text-[#64748B] tabular-nums">
                      {sent} sent / {total} total
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
                    {sentW > 0 && (
                      <div
                        style={{ width: `${sentW}%` }}
                        className="h-full bg-[#3B5BDB] transition-all duration-500"
                      />
                    )}
                    {failW > 0 && (
                      <div
                        style={{ width: `${failW}%` }}
                        className="h-full bg-rose-500 transition-all duration-500"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="analytics-enter saas-card rounded-2xl p-6">
        <h3 className="text-base font-semibold text-[#172554] mb-4">All Sent Batches</h3>
        <div className="overflow-x-auto rounded-xl border border-[#E6EAF2]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8F9FC] border-b border-[#E6EAF2] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Batch Name</th>
                <th className="px-4 py-3">Sent By</th>
                <th className="px-4 py-3">File Type</th>
                <th className="px-4 py-3">Delivered</th>
                <th className="px-4 py-3">Summary Report</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {campaigns.map((c) => (
                <tr key={c._id} className="hover:bg-[#F8F9FC]/70">
                  <td className="px-4 py-3 font-semibold text-[#172554]">{c.title}</td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">
                    {c.senderName || 'Certify'}
                    {c.senderEmail ? ` (${c.senderEmail})` : ''}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-[#172554]">
                      {c.outputFormat}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold tabular-nums text-[#172554]">
                    {c.stats?.sent || 0} / {c.stats?.total || 0}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {c.reportStatus?.status === 'sent' ? (
                      <span className="text-emerald-700 font-semibold">
                        Sent ({c.reportStatus.recipientEmail})
                      </span>
                    ) : (
                      <span className="text-[#64748B]">Not sent</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectCampaign(c._id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#3B5BDB] hover:bg-[#3B5BDB]/5"
                    >
                      View
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
