import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Send,
  MailCheck,
  Loader2,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Paperclip,
  Sparkles,
  Mail,
  Building2,
} from 'lucide-react';
import { api } from '../services/api.js';
import { MailDispatchIllustration } from './Illustrations.jsx';

function escapeHtmlSafe(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toEmailHtml(input) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '<p></p>';
  // If user wrote HTML tags explicitly, sanitize scripts/events and keep markup
  if (/<(p|br|strong|b|em|i|div|ul|ol|li|a|h[1-6])\b/i.test(trimmed)) {
    return trimmed
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
      .replace(/\son\w+="[^"]*"/gi, '')
      .replace(/\son\w+='[^']*'/gi, '');
  }
  // Otherwise convert plain text paragraphs & line breaks cleanly to HTML
  return escapeHtmlSafe(trimmed)
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, '<br/>')}</p>`)
    .join('\n');
}

function renderSafeEmailPreview(bodyText, sampleName) {
  const html = toEmailHtml(bodyText);
  return html.replace(/\{\{\s*name\s*\}\}/gi, escapeHtmlSafe(sampleName || 'Aarav Sharma'));
}

function formatStatusBadge(status) {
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

export default function Step4SendCampaign({
  template,
  placementBox,
  typography,
  demoName,
  sheetState,
  mailStatus,
  activeCampaign,
  setActiveCampaign,
  onCampaignUpdated,
}) {
  const rootRef = useRef(null);
  const [title, setTitle] = useState(`${template?.title || 'Certificate'} Dispatch`);
  const [outputFormat, setOutputFormat] = useState('pdf');
  const defaultInitialEmail =
    mailStatus?.fromEmail && mailStatus.fromEmail !== 'certificates@example.com'
      ? mailStatus.fromEmail
      : '';
  const [senderName, setSenderName] = useState(mailStatus?.fromName || 'Certify Team');
  const [senderEmail, setSenderEmail] = useState(defaultInitialEmail);
  const [sendReport, setSendReport] = useState(true);
  const [reportEmail, setReportEmail] = useState(defaultInitialEmail);
  const [resendReportEmail, setResendReportEmail] = useState('');
  const [sendingReport, setSendingReport] = useState(false);

  const [emailSubject, setEmailSubject] = useState('Your Certificate of Achievement — {{name}}');
  const [emailBodyText, setEmailBodyText] = useState(
    'Hi {{name}},\n\nCongratulations! Please find your personalized certificate attached to this email.\n\nBest regards,\nCertify Team'
  );

  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const [launching, setLaunching] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.campaign-enter', {
        y: 14,
        opacity: 0,
        duration: 0.4,
        stagger: 0.07,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, [Boolean(activeCampaign?.campaign)]);

  const selectedRecipients = sheetState
    ? sheetState.validation.recipients.filter(
        (r) => r.isValid && sheetState.includedMap[r.rowNumber]
      )
    : [];

  useEffect(() => {
    if (!activeCampaign?.campaign?._id) return;
    const status = activeCampaign.campaign.status;
    const reportPending =
      activeCampaign.campaign.reportStatus?.enabled &&
      ['pending', 'sending'].includes(activeCampaign.campaign.reportStatus?.status);

    if (!['queued', 'sending'].includes(status) && !reportPending) return;

    const timer = setInterval(async () => {
      try {
        const fresh = await api.getCampaign(activeCampaign.campaign._id);
        setActiveCampaign(fresh);
        onCampaignUpdated?.(fresh.campaign);
      } catch (err) {
        console.warn('Polling error:', err);
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [
    activeCampaign?.campaign?._id,
    activeCampaign?.campaign?.status,
    activeCampaign?.campaign?.reportStatus?.status,
    setActiveCampaign,
    onCampaignUpdated,
  ]);

  const handleSendTest = async (e) => {
    e.preventDefault();
    if (!template?._id) return;
    setError('');
    setTestResult(null);
    setSendingTest(true);
    try {
      const res = await api.sendTestEmail({
        templateId: template._id,
        recipientName: demoName || 'Aarav Sharma',
        recipientEmail: testEmail.trim(),
        outputFormat,
        senderName: senderName.trim(),
        senderEmail: senderEmail.trim(),
        emailSubject,
        emailBodyHtml: toEmailHtml(emailBodyText),
        placementBox,
        typography,
      });
      setTestResult(res);
    } catch (err) {
      setError(err.message || 'Could not send test email.');
    } finally {
      setSendingTest(false);
    }
  };

  const handleLaunchCampaign = async () => {
    if (!selectedRecipients.length || !template?._id) return;
    const effectiveReportEmail = sendReport ? reportEmail.trim() || senderEmail.trim() : '';
    if (sendReport && !effectiveReportEmail) {
      setError('Please enter your email ID to receive the final summary report.');
      return;
    }

    setError('');
    setLaunching(true);
    try {
      await api.updateTemplate(template._id, { placementBox, typography });

      const data = await api.createCampaign({
        templateId: template._id,
        title: title.trim() || `${template.title} Dispatch`,
        sourceType: sheetState?.sourceType || 'file_upload',
        sourceName: sheetState?.sourceName || '',
        outputFormat,
        senderName: senderName.trim(),
        senderEmail: senderEmail.trim(),
        reportEmail: effectiveReportEmail,
        emailSubject,
        emailBodyHtml: toEmailHtml(emailBodyText),
        recipients: selectedRecipients.map((r) => ({
          rowNumber: r.rowNumber,
          name: r.name,
          email: r.email,
        })),
      });
      setResendReportEmail(effectiveReportEmail);
      setActiveCampaign(data);
      onCampaignUpdated?.(data.campaign);
    } catch (err) {
      setError(err.message || 'Could not start sending certificates.');
    } finally {
      setLaunching(false);
    }
  };

  const handleRetryFailed = async () => {
    if (!activeCampaign?.campaign?._id) return;
    setError('');
    setRetrying(true);
    try {
      const data = await api.retryFailedCampaign(activeCampaign.campaign._id);
      setActiveCampaign(data);
      onCampaignUpdated?.(data.campaign);
    } catch (err) {
      setError(err.message || 'Retry failed.');
    } finally {
      setRetrying(false);
    }
  };

  const handleResendReport = async (e) => {
    e.preventDefault();
    if (!activeCampaign?.campaign?._id) return;
    const target = (
      resendReportEmail ||
      activeCampaign.campaign.reportStatus?.recipientEmail ||
      ''
    ).trim();
    if (!target) return;
    setError('');
    setSendingReport(true);
    try {
      const data = await api.sendCampaignReport(activeCampaign.campaign._id, target);
      setActiveCampaign(data);
      onCampaignUpdated?.(data.campaign);
    } catch (err) {
      setError(err.message || 'Could not send summary report.');
    } finally {
      setSendingReport(false);
    }
  };

  const insertNameVariable = () => {
    setEmailBodyText((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}{{name}}`);
  };

  const camp = activeCampaign?.campaign;
  const jobs = activeCampaign?.jobs || [];
  const pct = camp?.stats?.total
    ? Math.round(((camp.stats.sent + camp.stats.failed) / camp.stats.total) * 100)
    : 0;

  const sampleRecipientName = demoName || selectedRecipients[0]?.name || 'Aarav Sharma';
  const safeAttachmentBase =
    sampleRecipientName
      .replace(/[^a-zA-Z0-9 _-]+/g, '')
      .trim()
      .replace(/\s+/g, '_') || 'Certificate';

  return (
    <div ref={rootRef} className="space-y-6">
      {mailStatus && !mailStatus.smtpConfigured && (
        <div className="campaign-enter flex items-start gap-3 rounded-2xl border border-[#D6B56D]/60 bg-[#F7F0DE]/70 px-4 py-3 text-sm text-[#172554]">
          <AlertTriangle className="w-5 h-5 text-[#9A7424] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Test Email Mode Active</p>
            <p className="text-xs text-[#64748B] mt-0.5">
              Emails will be saved as safe preview links instead of going to live inboxes. Connect
              your email account in Settings / server setup when ready to send live.
            </p>
          </div>
        </div>
      )}

      {!camp ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Email Setup */}
          <div className="campaign-enter xl:col-span-7 saas-card rounded-2xl p-6 space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#3B5BDB]">
                Step 4 of 4
              </span>
              <h2 className="font-serif-display text-2xl font-semibold text-[#172554] mt-1">
                Email Setup &amp; Send
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
                  Event / Batch Name
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2 text-sm focus:bg-white focus:border-[#3B5BDB] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
                  Certificate File Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'pdf', label: 'PDF Document' },
                    { id: 'png', label: 'Image (PNG)' },
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setOutputFormat(fmt.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        outputFormat === fmt.id
                          ? 'border-[#3B5BDB] bg-[#3B5BDB]/10 text-[#3B5BDB]'
                          : 'border-slate-200 bg-[#F8F9FC] text-[#64748B] hover:text-[#172554]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sender Identity & Summary Report */}
            <div className="rounded-2xl border border-[#E6EAF2] bg-[#F8F9FC] p-4 space-y-3.5">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#3B5BDB]" />
                <span className="text-xs font-semibold uppercase tracking-wide text-[#172554]">
                  Sender Details (Who is sending?)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">
                    Organization / Club Name
                  </label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="e.g., IEEE Student Chapter"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">
                    Organization / Club Email
                  </label>
                  <input
                    type="email"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="events@yourclub.org"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <p className="text-[11px] text-[#64748B] leading-relaxed">
                Receivers will see this organization name and reply address on their certificate
                email.
              </p>

              <div className="pt-3 border-t border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#172554] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendReport}
                      onChange={(e) => setSendReport(e.target.checked)}
                      className="rounded border-slate-300 text-[#3B5BDB] focus:ring-[#3B5BDB]"
                    />
                    Send me a final summary report after all certificates are sent
                  </label>
                  {sendReport && senderEmail.trim() && (
                    <button
                      type="button"
                      onClick={() => setReportEmail(senderEmail.trim())}
                      className="text-[11px] font-semibold text-[#3B5BDB] hover:underline shrink-0"
                    >
                      Use Sender Email
                    </button>
                  )}
                </div>

                {sendReport && (
                  <input
                    type="email"
                    value={reportEmail}
                    onChange={(e) => setReportEmail(e.target.value)}
                    placeholder={senderEmail.trim() || 'your.email@example.com (Report Recipient)'}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                )}
              </div>
            </div>

            {/* Subject & Message */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  Email Message
                </label>
                <button
                  type="button"
                  onClick={insertNameVariable}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB]/10 px-2.5 py-1 text-[11px] font-semibold text-[#3B5BDB] hover:bg-[#3B5BDB]/15"
                >
                  <Sparkles className="w-3 h-3" />
                  Add Recipient Name
                </button>
              </div>

              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="Subject line..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2 text-sm focus:bg-white focus:border-[#3B5BDB] focus:outline-none"
              />

              <textarea
                rows={5}
                value={emailBodyText}
                onChange={(e) => setEmailBodyText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2.5 text-sm leading-relaxed focus:bg-white focus:border-[#3B5BDB] focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div className="pt-3 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100">
              <div className="text-xs text-[#64748B]">
                Ready to send to{' '}
                <strong className="text-[#172554] tabular-nums">{selectedRecipients.length}</strong>{' '}
                recipient{selectedRecipients.length === 1 ? '' : 's'}
              </div>
              <button
                type="button"
                disabled={launching || selectedRecipients.length === 0 || !template?._id}
                onClick={handleLaunchCampaign}
                className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer"
              >
                {launching ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#D6B56D]" />
                ) : (
                  <Send className="w-4 h-4 text-[#D6B56D]" />
                )}
                Send All Certificates
              </button>
            </div>
          </div>

          {/* Right: Live Email Preview + Test Email */}
          <div className="campaign-enter xl:col-span-5 space-y-5">
            <div className="saas-card rounded-2xl overflow-hidden">
              <div className="bg-[#172554] px-5 py-3.5 flex items-center justify-between text-white">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#D6B56D]" />
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Email Preview
                  </span>
                </div>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-medium">
                  For: {sampleRecipientName}
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="space-y-1.5 text-xs border-b border-slate-100 pb-3.5">
                  <div className="flex gap-2">
                    <span className="text-[#64748B] w-14 shrink-0">From:</span>
                    <span className="font-semibold text-[#172554] truncate">
                      {senderName || 'Certify Team'}
                      {senderEmail ? ` (${senderEmail})` : ''}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className="text-[#64748B] w-14 shrink-0">Subject:</span>
                    <span className="font-semibold text-[#1E293B]">
                      {emailSubject.replace(/\{\{\s*name\s*\}\}/gi, sampleRecipientName)}
                    </span>
                  </div>
                </div>

                <div
                  className="text-sm text-[#1E293B] leading-relaxed space-y-2 min-h-[90px]"
                  dangerouslySetInnerHTML={{
                    __html: renderSafeEmailPreview(emailBodyText, sampleRecipientName),
                  }}
                />

                <div className="rounded-xl border border-[#E6EAF2] bg-[#F8F9FC] p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-lg bg-[#3B5BDB]/10 text-[#3B5BDB] flex items-center justify-center shrink-0">
                      <Paperclip className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#172554] truncate">
                        {safeAttachmentBase}_Certificate.{outputFormat}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Attached personalized certificate
                      </p>
                    </div>
                  </div>
                  <MailDispatchIllustration className="w-12 h-10 shrink-0 hidden sm:block" />
                </div>
              </div>
            </div>

            <div className="saas-card rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <MailCheck className="w-5 h-5 text-[#3B5BDB]" />
                <h3 className="text-sm font-semibold text-[#172554]">Send a Test Email First</h3>
              </div>
              <p className="text-xs text-[#64748B]">
                Send one sample certificate for <strong>&ldquo;{sampleRecipientName}&rdquo;</strong>{' '}
                to yourself before emailing everyone.
              </p>

              <form onSubmit={handleSendTest} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  required
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-sm focus:bg-white focus:border-[#3B5BDB] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingTest || !template?._id}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B5BDB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F4AC7] disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  {sendingTest ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    'Send Test'
                  )}
                </button>
              </form>

              {testResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 space-y-1">
                  <p className="font-semibold">Test email sent!</p>
                  {testResult.previewUrl && (
                    <a
                      href={testResult.previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#3B5BDB] underline"
                    >
                      Open Email Preview
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Live Sending Tracker */
        <div className="campaign-enter saas-card rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#3B5BDB]">
                Delivery Progress
              </span>
              <h2 className="font-serif-display text-2xl font-semibold text-[#172554] mt-0.5">
                {camp.title}
              </h2>
              <p className="text-xs text-[#64748B] mt-1">
                Status: <strong className="text-[#172554]">{formatStatusBadge(camp.status)}</strong>
                {(camp.senderName || camp.senderEmail) && (
                  <>
                    {' '}· From:{' '}
                    <strong>
                      {camp.senderName || ''}
                      {camp.senderEmail ? ` (${camp.senderEmail})` : ''}
                    </strong>
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {camp.stats.failed > 0 && (
                <button
                  type="button"
                  disabled={retrying}
                  onClick={handleRetryFailed}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
                  Retry Failed ({camp.stats.failed})
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveCampaign(null)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#172554] hover:bg-[#F8F9FC]"
              >
                New Send
              </button>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#172554] mb-1.5 tabular-nums">
              <span>
                Processed {camp.stats.sent + camp.stats.failed} of {camp.stats.total} certificates
              </span>
              <span>{pct}%</span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                style={{ width: `${pct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#172554] via-[#3B5BDB] to-emerald-500 transition-all duration-300"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
              <div className="rounded-xl bg-[#F8F9FC] border border-[#E6EAF2] p-3.5">
                <p className="text-[#64748B] font-medium">Total</p>
                <p className="text-xl font-bold text-[#172554] tabular-nums mt-0.5">
                  {camp.stats.total}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5">
                <p className="text-amber-700 font-medium">Sending</p>
                <p className="text-xl font-bold text-amber-900 tabular-nums mt-0.5">
                  {camp.stats.pending + camp.stats.processing}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
                <p className="text-emerald-700 font-medium">Sent</p>
                <p className="text-xl font-bold text-emerald-900 tabular-nums mt-0.5">
                  {camp.stats.sent}
                </p>
              </div>
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5">
                <p className="text-rose-700 font-medium">Failed</p>
                <p className="text-xl font-bold text-rose-900 tabular-nums mt-0.5">
                  {camp.stats.failed}
                </p>
              </div>
            </div>
          </div>

          {/* Final Summary Report Card */}
          <div className="rounded-2xl border border-[#E6EAF2] bg-[#F8F9FC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 text-xs">
              <div className="h-8 w-8 rounded-xl bg-[#172554] text-[#D6B56D] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <p className="font-semibold text-[#172554]">Final Summary Report</p>
                {camp.reportStatus?.status === 'sent' && (
                  <p className="text-emerald-700 mt-0.5">
                    Report sent to <strong>{camp.reportStatus.recipientEmail}</strong>
                    {camp.reportStatus.previewUrl && (
                      <>
                        {' · '}
                        <a
                          href={camp.reportStatus.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#3B5BDB] underline inline-flex items-center gap-0.5 font-semibold"
                        >
                          Open Report Preview <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </p>
                )}
                {(camp.reportStatus?.status === 'pending' ||
                  camp.reportStatus?.status === 'sending') && (
                  <p className="text-amber-700 mt-0.5">
                    Report will be sent to <strong>{camp.reportStatus.recipientEmail}</strong> once
                    all certificates finish sending...
                  </p>
                )}
                {camp.reportStatus?.status === 'failed' && (
                  <p className="text-rose-600 mt-0.5">
                    Could not send report to {camp.reportStatus.recipientEmail}:{' '}
                    {camp.reportStatus.lastError}
                  </p>
                )}
                {(!camp.reportStatus?.enabled || camp.reportStatus?.status === 'not_requested') && (
                  <p className="text-[#64748B] mt-0.5">
                    Enter your email below to receive the complete summary report.
                  </p>
                )}
              </div>
            </div>

            <form onSubmit={handleResendReport} className="flex items-center gap-2 shrink-0">
              <input
                type="email"
                required
                value={resendReportEmail || camp.reportStatus?.recipientEmail || ''}
                onChange={(e) => setResendReportEmail(e.target.value)}
                placeholder="your.email@example.com"
                className="w-48 sm:w-56 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={sendingReport}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B5BDB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2F4AC7] disabled:opacity-50"
              >
                {sendingReport ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                {camp.reportStatus?.status === 'sent' ? 'Resend' : 'Send Report'}
              </button>
            </form>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-xl border border-[#E6EAF2]">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-[#F8F9FC] border-b border-[#E6EAF2] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {jobs.map((job) => (
                  <tr key={job._id} className="hover:bg-[#F8F9FC]/60">
                    <td className="px-4 py-2.5 text-xs text-[#64748B] tabular-nums">
                      #{job.rowNumber}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#172554]">{job.name}</td>
                    <td className="px-4 py-2.5 text-[#1E293B]">{job.email}</td>
                    <td className="px-4 py-2.5 text-xs font-semibold">
                      {job.status === 'sent' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Sent
                        </span>
                      )}
                      {job.status === 'failed' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-rose-700">
                          <XCircle className="w-3.5 h-3.5" /> Failed
                        </span>
                      )}
                      {(job.status === 'pending' || job.status === 'processing') && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-amber-700">
                          <Clock className="w-3.5 h-3.5" /> Sending
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      {job.lastError ? (
                        <span className="text-rose-600">{job.lastError}</span>
                      ) : job.previewUrl ? (
                        <a
                          href={job.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#3B5BDB] hover:underline"
                        >
                          View Email <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[#64748B]">{job.messageId ? 'Delivered' : '—'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
