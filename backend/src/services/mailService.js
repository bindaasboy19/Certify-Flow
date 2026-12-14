import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;
let cachedTransportMode = null;
let etherealAccountInfo = null;

export function isSmtpConfigured() {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

export async function getMailTransport() {
  if (cachedTransporter) {
    return {
      transporter: cachedTransporter,
      transportMode: cachedTransportMode,
      etherealUser: etherealAccountInfo?.user || null,
    };
  }

  if (isSmtpConfigured()) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
      rateDelta: 1000,
      rateLimit: Math.max(1, env.mailConcurrency),
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
    cachedTransportMode = 'configured_smtp';
    return {
      transporter: cachedTransporter,
      transportMode: cachedTransportMode,
      etherealUser: null,
    };
  }

  // Fallback to Nodemailer Ethereal test inbox when real SMTP credentials are not configured yet
  etherealAccountInfo = await nodemailer.createTestAccount();
  cachedTransporter = nodemailer.createTransport({
    host: etherealAccountInfo.smtp.host,
    port: etherealAccountInfo.smtp.port,
    secure: etherealAccountInfo.smtp.secure,
    pool: true,
    maxConnections: 2,
    auth: {
      user: etherealAccountInfo.user,
      pass: etherealAccountInfo.pass,
    },
  });
  cachedTransportMode = 'ethereal_test';
  console.log(`Using Nodemailer Ethereal test inbox (${etherealAccountInfo.user}) because SMTP_HOST is empty.`);

  return {
    transporter: cachedTransporter,
    transportMode: cachedTransportMode,
    etherealUser: etherealAccountInfo.user,
  };
}

export function getMailConfigStatus() {
  return {
    smtpConfigured: isSmtpConfigured(),
    transportMode: isSmtpConfigured() ? 'configured_smtp' : 'ethereal_test',
    smtpHost: env.smtp.host || 'smtp.ethereal.email (auto test mode)',
    fromEmail: env.smtp.fromEmail,
    fromName: env.smtp.fromName,
  };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function interpolateEmailTemplate(templateStr, name) {
  const safePlain = String(name || '');
  return String(templateStr || '').replace(/\{\{\s*name\s*\}\}/gi, safePlain);
}

export function interpolateEmailHtml(templateHtml, name) {
  const safeHtml = escapeHtml(String(name || ''));
  return String(templateHtml || '').replace(/\{\{\s*name\s*\}\}/gi, safeHtml);
}

export function formatSenderAddress(senderName, senderEmail) {
  const rawName = String(senderName || '').replace(/[\r\n]+/g, ' ').trim();
  const safeName = (rawName || env.smtp.fromName || 'Certify')
    .replace(/"/g, '\\"')
    .trim();

  const rawEmail = String(senderEmail || '').replace(/[\r\n\s]+/g, '').trim();
  const safeEmail = rawEmail || env.smtp.fromEmail;

  return {
    from: `"${safeName}" <${safeEmail}>`,
    replyTo: safeEmail,
    senderName: safeName,
    senderEmail: safeEmail,
  };
}

export async function sendCertificateEmail({
  toEmail,
  recipientName,
  senderName,
  senderEmail,
  subjectTemplate,
  bodyHtmlTemplate,
  attachmentBuffer,
  attachmentMimeType,
  attachmentExtension,
}) {
  const { transporter, transportMode } = await getMailTransport();
  const sender = formatSenderAddress(senderName, senderEmail);

  const safeFileName =
    (recipientName || 'Certificate')
      .replace(/[^a-zA-Z0-9 _-]+/g, '')
      .trim()
      .replace(/\s+/g, '_') || 'Certificate';

  const subject = interpolateEmailTemplate(
    subjectTemplate || 'Your Certificate — {{name}}',
    recipientName
  );
  const html = interpolateEmailHtml(
    bodyHtmlTemplate ||
      '<p>Hi <strong>{{name}}</strong>,</p><p>Please find your certificate attached.</p>',
    recipientName
  );

  const info = await transporter.sendMail({
    from: sender.from,
    replyTo: sender.replyTo,
    to: toEmail,
    subject,
    html,
    attachments: [
      {
        filename: `${safeFileName}_Certificate.${attachmentExtension}`,
        content: attachmentBuffer,
        contentType: attachmentMimeType,
      },
    ],
  });

  const previewUrl =
    transportMode === 'ethereal_test' ? nodemailer.getTestMessageUrl(info) || '' : '';

  return {
    messageId: info.messageId || '',
    previewUrl,
    transportMode,
  };
}

function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDuration(startedAt, completedAt) {
  if (!startedAt || !completedAt) return '—';
  const diffSec = Math.max(0, Math.round((new Date(completedAt) - new Date(startedAt)) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins}m ${secs}s`;
}

export function buildDispatchReport({ campaign, template, jobs }) {
  const total = jobs.length;
  const sentCount = jobs.filter((j) => j.status === 'sent').length;
  const failedCount = jobs.filter((j) => j.status === 'failed').length;
  const successRate = total > 0 ? Math.round((sentCount / total) * 100) : 0;

  const sender = formatSenderAddress(campaign.senderName, campaign.senderEmail);
  const statusLabel = String(campaign.status || 'completed')
    .replace(/_/g, ' ')
    .toUpperCase();

  const csvHeader = [
    'Row',
    'Name',
    'Email',
    'Status',
    'AutoFitFontSizePx',
    'Attempts',
    'MessageId',
    'SentAt',
    'Error',
  ].join(',');

  const csvLines = jobs.map((j) =>
    [
      escapeCsvCell(j.rowNumber),
      escapeCsvCell(j.name),
      escapeCsvCell(j.email),
      escapeCsvCell(j.status),
      escapeCsvCell(j.computedFontSize ?? ''),
      escapeCsvCell(j.attempts ?? 0),
      escapeCsvCell(j.messageId || ''),
      escapeCsvCell(j.sentAt ? new Date(j.sentAt).toISOString() : ''),
      escapeCsvCell(j.lastError || ''),
    ].join(',')
  );

  // UTF-8 BOM for clean Excel compatibility
  const csvBuffer = Buffer.from(`\uFEFF${[csvHeader, ...csvLines].join('\r\n')}`, 'utf8');

  const htmlLimit = 500;
  const visibleJobs = jobs.slice(0, htmlLimit);
  const rowsHtml = visibleJobs
    .map((j) => {
      const badgeColor =
        j.status === 'sent'
          ? 'background:#dcfce7;color:#166534;'
          : j.status === 'failed'
            ? 'background:#fee2e2;color:#991b1b;'
            : 'background:#fef3c7;color:#92400e;';
      const detail = j.lastError
        ? escapeHtml(j.lastError)
        : j.sentAt
          ? escapeHtml(new Date(j.sentAt).toLocaleString())
          : escapeHtml(j.messageId || '—');

      return `<tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:12px;">#${j.rowNumber}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;font-size:13px;">${escapeHtml(j.name)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#334155;font-size:13px;">${escapeHtml(j.email)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-size:12px;">${j.computedFontSize ? `${j.computedFontSize}px` : '—'}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:11px;">
          <span style="display:inline-block;padding:2px 8px;border-radius:999px;font-weight:600;${badgeColor}">${escapeHtml(j.status.toUpperCase())}</span>
        </td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-size:12px;">${detail}</td>
      </tr>`;
    })
    .join('\n');

  const truncatedNotice =
    jobs.length > htmlLimit
      ? `<p style="font-size:12px;color:#64748b;margin-top:8px;">Showing first ${htmlLimit} of ${jobs.length} rows. Open the attached CSV file for the full list.</p>`
      : '';

  const subject = `Certificate Dispatch Report: ${campaign.title} (${sentCount}/${total} Sent)`;
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:760px;margin:0 auto;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <div style="background:#4f46e5;color:#ffffff;padding:20px 24px;">
      <p style="margin:0;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;">Certify Dispatch Summary Report</p>
      <h1 style="margin:6px 0 0;font-size:20px;">${escapeHtml(campaign.title)}</h1>
    </div>

    <div style="padding:20px 24px;">
      <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
        <tr>
          <td style="width:25%;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
            <div style="font-size:11px;color:#64748b;">Total</div>
            <div style="font-size:20px;font-weight:700;color:#0f172a;">${total}</div>
          </td>
          <td style="width:25%;padding:10px;background:#f0fdf4;border:1px solid #bbf7d0;">
            <div style="font-size:11px;color:#166534;">Sent</div>
            <div style="font-size:20px;font-weight:700;color:#14532d;">${sentCount}</div>
          </td>
          <td style="width:25%;padding:10px;background:#fef2f2;border:1px solid #fecaca;">
            <div style="font-size:11px;color:#991b1b;">Failed</div>
            <div style="font-size:20px;font-weight:700;color:#7f1d1d;">${failedCount}</div>
          </td>
          <td style="width:25%;padding:10px;background:#eef2ff;border:1px solid #c7d2fe;">
            <div style="font-size:11px;color:#3730a3;">Success Rate</div>
            <div style="font-size:20px;font-weight:700;color:#312e81;">${successRate}%</div>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;background:#f8fafc;border:1px solid #e2e8f0;">
        <tr><td style="padding:7px 12px;color:#64748b;width:170px;">Status</td><td style="padding:7px 12px;font-weight:600;">${escapeHtml(statusLabel)}</td></tr>
        <tr><td style="padding:7px 12px;color:#64748b;">Certificate Template</td><td style="padding:7px 12px;">${escapeHtml(template?.title || 'Template')} (${template?.naturalWidth || '?'} × ${template?.naturalHeight || '?'}px)</td></tr>
        <tr><td style="padding:7px 12px;color:#64748b;">Output Format &amp; Font</td><td style="padding:7px 12px;">${escapeHtml(String(campaign.outputFormat || 'pdf').toUpperCase())} · Font ID: ${escapeHtml(template?.typography?.fontId || 'default')} (${escapeHtml(template?.typography?.colorHex || '#1E293B')})</td></tr>
        <tr><td style="padding:7px 12px;color:#64748b;">Sender Identity</td><td style="padding:7px 12px;">${escapeHtml(sender.from)}</td></tr>
        <tr><td style="padding:7px 12px;color:#64748b;">Sheet Source</td><td style="padding:7px 12px;">${escapeHtml(campaign.sourceName || campaign.sourceType || 'Uploaded Sheet')}</td></tr>
        <tr><td style="padding:7px 12px;color:#64748b;">Email Subject</td><td style="padding:7px 12px;">${escapeHtml(campaign.emailSubject || '')}</td></tr>
        <tr><td style="padding:7px 12px;color:#64748b;">Started / Completed</td><td style="padding:7px 12px;">${campaign.createdAt ? escapeHtml(new Date(campaign.createdAt).toLocaleString()) : '—'} → ${campaign.completedAt ? escapeHtml(new Date(campaign.completedAt).toLocaleString()) : '—'} (${formatDuration(campaign.createdAt, campaign.completedAt)})</td></tr>
      </table>

      <h3 style="margin:0 0 10px;font-size:14px;color:#0f172a;">Recipient Delivery Log</h3>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;">
        <thead>
          <tr style="background:#f1f5f9;text-align:left;font-size:11px;text-transform:uppercase;color:#475569;">
            <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Row</th>
            <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Name</th>
            <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Email</th>
            <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Font Size</th>
            <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Status</th>
            <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Details / Error</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
      ${truncatedNotice}
      <p style="font-size:12px;color:#64748b;margin-top:16px;">A complete CSV copy of this report is attached to this email.</p>
    </div>
  </div>`;

  const safeTitle =
    String(campaign.title || 'Certify_Campaign')
      .replace(/[^a-zA-Z0-9 _-]+/g, '')
      .trim()
      .replace(/\s+/g, '_') || 'Certify_Campaign';

  return {
    subject,
    html,
    csvBuffer,
    csvFilename: `${safeTitle}_Dispatch_Report.csv`,
  };
}

export async function sendDispatchReportEmail({ toEmail, campaign, template, jobs }) {
  const { transporter, transportMode } = await getMailTransport();
  const sender = formatSenderAddress(campaign.senderName, campaign.senderEmail);
  const report = buildDispatchReport({ campaign, template, jobs });

  const info = await transporter.sendMail({
    from: sender.from,
    replyTo: sender.replyTo,
    to: toEmail,
    subject: report.subject,
    html: report.html,
    attachments: [
      {
        filename: report.csvFilename,
        content: report.csvBuffer,
        contentType: 'text/csv; charset=utf-8',
      },
    ],
  });

  const previewUrl =
    transportMode === 'ethereal_test' ? nodemailer.getTestMessageUrl(info) || '' : '';

  return {
    messageId: info.messageId || '',
    previewUrl,
    transportMode,
  };
}
