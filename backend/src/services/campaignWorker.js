import pLimit from 'p-limit';
import { Campaign } from '../models/Campaign.js';
import { RecipientJob } from '../models/RecipientJob.js';
import { Template } from '../models/Template.js';
import { env } from '../config/env.js';
import { renderCertificate } from './renderService.js';
import { sendCertificateEmail, sendDispatchReportEmail } from './mailService.js';

const activeCampaignWorkers = new Set();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function refreshCampaignStats(campaignId) {
  const counts = await RecipientJob.aggregate([
    { $match: { campaignId } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const stats = { total: 0, pending: 0, processing: 0, sent: 0, failed: 0 };
  for (const row of counts) {
    if (row._id in stats) {
      stats[row._id] = row.count;
      stats.total += row.count;
    }
  }

  let status = 'sending';
  let completedAt = null;
  if (stats.pending === 0 && stats.processing === 0) {
    completedAt = new Date();
    if (stats.failed === 0) {
      status = 'completed';
    } else if (stats.sent > 0) {
      status = 'completed_with_errors';
    } else {
      status = 'failed';
    }
  }

  await Campaign.findByIdAndUpdate(campaignId, {
    stats,
    status,
    completedAt,
  });

  return { stats, status };
}

async function processSingleRecipient(campaign, template, jobId) {
  const job = await RecipientJob.findOneAndUpdate(
    { _id: jobId, status: 'pending' },
    { $set: { status: 'processing' }, $inc: { attempts: 1 } },
    { new: true }
  );

  if (!job) return;

  try {
    const rendered = await renderCertificate({
      template,
      recipientName: job.name,
      outputFormat: campaign.outputFormat,
    });

    const mailResult = await sendCertificateEmail({
      toEmail: job.email,
      recipientName: job.name,
      senderName: campaign.senderName,
      senderEmail: campaign.senderEmail,
      subjectTemplate: campaign.emailSubject,
      bodyHtmlTemplate: campaign.emailBodyHtml,
      attachmentBuffer: rendered.buffer,
      attachmentMimeType: rendered.mimeType,
      attachmentExtension: rendered.extension,
    });

    await RecipientJob.findByIdAndUpdate(job._id, {
      status: 'sent',
      computedFontSize: rendered.layout.fontSize,
      messageId: mailResult.messageId,
      previewUrl: mailResult.previewUrl,
      lastError: '',
      sentAt: new Date(),
    });
  } catch (err) {
    await RecipientJob.findByIdAndUpdate(job._id, {
      status: 'failed',
      lastError: err?.message || 'Failed to render or send email',
    });
  }

  if (env.mailDelayMs > 0) {
    await sleep(env.mailDelayMs);
  }
}

export function enqueueCampaign(campaignId) {
  const key = String(campaignId);
  if (activeCampaignWorkers.has(key)) {
    return;
  }

  activeCampaignWorkers.add(key);

  (async () => {
    try {
      const campaign = await Campaign.findById(campaignId);
      if (!campaign) return;

      const template = await Template.findById(campaign.templateId);
      if (!template) {
        await Campaign.findByIdAndUpdate(campaign._id, { status: 'failed' });
        return;
      }

      await Campaign.findByIdAndUpdate(campaign._id, { status: 'sending', completedAt: null });

      const pendingJobs = await RecipientJob.find({
        campaignId: campaign._id,
        status: 'pending',
      })
        .sort({ rowNumber: 1 })
        .select('_id')
        .lean();

      const limit = pLimit(env.mailConcurrency);
      await Promise.all(
        pendingJobs.map((job) =>
          limit(async () => {
            await processSingleRecipient(campaign, template, job._id);
            await refreshCampaignStats(campaign._id);
          })
        )
      );

      await refreshCampaignStats(campaign._id);
      await maybeSendCampaignReport(campaign._id);
    } catch (err) {
      console.error(`Campaign worker error for ${key}:`, err);
    } finally {
      activeCampaignWorkers.delete(key);
    }
  })();
}

export async function maybeSendCampaignReport(campaignId, overrideRecipientEmail = null) {
  let campaign;
  if (overrideRecipientEmail) {
    campaign = await Campaign.findByIdAndUpdate(
      campaignId,
      {
        $set: {
          'reportStatus.enabled': true,
          'reportStatus.recipientEmail': overrideRecipientEmail.trim().toLowerCase(),
          'reportStatus.status': 'sending',
          'reportStatus.lastError': '',
        },
      },
      { new: true }
    );
  } else {
    campaign = await Campaign.findOneAndUpdate(
      {
        _id: campaignId,
        'reportStatus.enabled': true,
        'reportStatus.status': 'pending',
        'stats.pending': 0,
        'stats.processing': 0,
      },
      { $set: { 'reportStatus.status': 'sending', 'reportStatus.lastError': '' } },
      { new: true }
    );
  }

  if (!campaign) return null;

  const targetEmail = campaign.reportStatus?.recipientEmail;
  if (!targetEmail) {
    await Campaign.findByIdAndUpdate(campaign._id, {
      'reportStatus.status': 'failed',
      'reportStatus.lastError': 'No report recipient email specified.',
    });
    return null;
  }

  try {
    const [template, jobs] = await Promise.all([
      Template.findById(campaign.templateId).lean(),
      RecipientJob.find({ campaignId: campaign._id }).sort({ rowNumber: 1 }).lean(),
    ]);

    const mailRes = await sendDispatchReportEmail({
      toEmail: targetEmail,
      campaign: campaign.toObject(),
      template,
      jobs,
    });

    await Campaign.findByIdAndUpdate(campaign._id, {
      'reportStatus.status': 'sent',
      'reportStatus.sentAt': new Date(),
      'reportStatus.previewUrl': mailRes.previewUrl || '',
      'reportStatus.lastError': '',
    });

    return mailRes;
  } catch (err) {
    await Campaign.findByIdAndUpdate(campaign._id, {
      'reportStatus.status': 'failed',
      'reportStatus.lastError': err?.message || 'Failed to send dispatch report email.',
    });
    return null;
  }
}

export async function resumePendingCampaigns() {
  const stalled = await Campaign.find({ status: { $in: ['queued', 'sending'] } }).select('_id');
  for (const camp of stalled) {
    await RecipientJob.updateMany(
      { campaignId: camp._id, status: 'processing' },
      { $set: { status: 'pending' } }
    );
    await refreshCampaignStats(camp._id);
    enqueueCampaign(camp._id);
  }
}
