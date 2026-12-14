import express from 'express';
import { z } from 'zod';
import { Campaign } from '../models/Campaign.js';
import { RecipientJob } from '../models/RecipientJob.js';
import { Template } from '../models/Template.js';
import { renderCertificate } from '../services/renderService.js';
import { getMailConfigStatus, sendCertificateEmail } from '../services/mailService.js';
import {
  enqueueCampaign,
  maybeSendCampaignReport,
  refreshCampaignStats,
} from '../services/campaignWorker.js';
import { clampPlacementBox } from '../../../shared/fitText.js';

const router = express.Router();

const recipientInputSchema = z.object({
  rowNumber: z.number().int().positive().optional(),
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
});

const createCampaignSchema = z.object({
  templateId: z.string().min(1),
  title: z.string().trim().min(1).max(120).optional(),
  sourceType: z.enum(['file_upload', 'google_sheet_url']).optional(),
  sourceName: z.string().optional(),
  outputFormat: z.enum(['pdf', 'png']).default('pdf'),
  senderName: z.string().trim().max(120).optional(),
  senderEmail: z.union([z.string().trim().email(), z.literal('')]).optional(),
  reportEmail: z.union([z.string().trim().email(), z.literal('')]).optional(),
  emailSubject: z.string().trim().min(1).max(200),
  emailBodyHtml: z.string().trim().min(1).max(10000),
  recipients: z.array(recipientInputSchema).min(1).max(5000),
});

const testEmailSchema = z.object({
  templateId: z.string().min(1),
  recipientName: z.string().trim().min(1),
  recipientEmail: z.string().trim().email(),
  outputFormat: z.enum(['pdf', 'png']).default('pdf'),
  senderName: z.string().trim().max(120).optional(),
  senderEmail: z.union([z.string().trim().email(), z.literal('')]).optional(),
  reportEmail: z.union([z.string().trim().email(), z.literal('')]).optional(),
  emailSubject: z.string().trim().min(1).max(200),
  emailBodyHtml: z.string().trim().min(1).max(10000),
  placementBox: z
    .object({
      ymin: z.number().min(0).max(1000),
      xmin: z.number().min(0).max(1000),
      ymax: z.number().min(0).max(1000),
      xmax: z.number().min(0).max(1000),
      textAlign: z.enum(['left', 'center', 'right']).optional(),
    })
    .optional(),
  typography: z
    .object({
      fontId: z.string().min(1).optional(),
      colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
      uppercase: z.boolean().optional(),
      letterSpacingRatio: z.number().min(-0.05).max(0.4).optional(),
    })
    .optional(),
});

router.get('/', async (_req, res, next) => {
  try {
    const campaigns = await Campaign.find().sort({ createdAt: -1 }).limit(20).lean();
    res.json({ campaigns });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const campaign = await Campaign.findById(req.params.id).lean();
    if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });

    const jobs = await RecipientJob.find({ campaignId: campaign._id })
      .sort({ rowNumber: 1 })
      .lean();

    return res.json({ campaign, jobs });
  } catch (err) {
    return next(err);
  }
});

router.post('/test-email', async (req, res, next) => {
  try {
    const parsed = testEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid test email payload' });
    }

    const template = await Template.findById(parsed.data.templateId);
    if (!template) return res.status(404).json({ error: 'Template not found.' });

    const rendered = await renderCertificate({
      template,
      recipientName: parsed.data.recipientName,
      outputFormat: parsed.data.outputFormat,
      placementOverride: parsed.data.placementBox ? clampPlacementBox(parsed.data.placementBox) : null,
      typographyOverride: parsed.data.typography || null,
    });

    const mailRes = await sendCertificateEmail({
      toEmail: parsed.data.recipientEmail,
      recipientName: parsed.data.recipientName,
      senderName: parsed.data.senderName,
      senderEmail: parsed.data.senderEmail,
      subjectTemplate: parsed.data.emailSubject,
      bodyHtmlTemplate: parsed.data.emailBodyHtml,
      attachmentBuffer: rendered.buffer,
      attachmentMimeType: rendered.mimeType,
      attachmentExtension: rendered.extension,
    });

    return res.json({
      ok: true,
      computedFontSize: rendered.layout.fontSize,
      ...mailRes,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = createCampaignSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid campaign payload' });
    }

    const template = await Template.findById(parsed.data.templateId);
    if (!template) return res.status(404).json({ error: 'Template not found.' });

    const mailStatus = getMailConfigStatus();
    const total = parsed.data.recipients.length;
    const cleanReportEmail = (parsed.data.reportEmail || '').trim().toLowerCase();

    const campaign = await Campaign.create({
      templateId: template._id,
      title: parsed.data.title || `${template.title} Dispatch`,
      sourceType: parsed.data.sourceType || 'file_upload',
      sourceName: parsed.data.sourceName || '',
      outputFormat: parsed.data.outputFormat,
      senderName: parsed.data.senderName || mailStatus.fromName,
      senderEmail: parsed.data.senderEmail || mailStatus.fromEmail,
      emailSubject: parsed.data.emailSubject,
      emailBodyHtml: parsed.data.emailBodyHtml,
      status: 'queued',
      transportMode: mailStatus.transportMode,
      reportStatus: {
        enabled: Boolean(cleanReportEmail),
        recipientEmail: cleanReportEmail,
        status: cleanReportEmail ? 'pending' : 'not_requested',
      },
      stats: { total, pending: total, processing: 0, sent: 0, failed: 0 },
    });

    const jobDocs = parsed.data.recipients.map((rec, idx) => ({
      campaignId: campaign._id,
      rowNumber: rec.rowNumber ?? idx + 2,
      name: rec.name,
      email: rec.email.toLowerCase(),
      status: 'pending',
    }));

    await RecipientJob.insertMany(jobDocs);
    enqueueCampaign(campaign._id);

    const jobs = await RecipientJob.find({ campaignId: campaign._id }).sort({ rowNumber: 1 }).lean();
    return res.status(202).json({ campaign, jobs });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/retry-failed', async (req, res, next) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });

    const updated = await RecipientJob.updateMany(
      { campaignId: campaign._id, status: 'failed' },
      { $set: { status: 'pending', lastError: '' } }
    );

    if (updated.modifiedCount === 0) {
      return res.status(400).json({ error: 'No failed recipients to retry.' });
    }

    if (campaign.reportStatus?.enabled && campaign.reportStatus?.recipientEmail) {
      await Campaign.findByIdAndUpdate(campaign._id, {
        $set: {
          'reportStatus.status': 'pending',
          'reportStatus.lastError': '',
        },
      });
    }

    await refreshCampaignStats(campaign._id);
    enqueueCampaign(campaign._id);

    const freshCampaign = await Campaign.findById(campaign._id).lean();
    const jobs = await RecipientJob.find({ campaignId: campaign._id }).sort({ rowNumber: 1 }).lean();
    return res.json({ campaign: freshCampaign, jobs });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/send-report', async (req, res, next) => {
  try {
    const schema = z.object({
      reportEmail: z.string().trim().email(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid report recipient email ID.' });
    }

    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });

    await maybeSendCampaignReport(campaign._id, parsed.data.reportEmail);
    const freshCampaign = await Campaign.findById(campaign._id).lean();
    const jobs = await RecipientJob.find({ campaignId: campaign._id }).sort({ rowNumber: 1 }).lean();
    return res.json({ campaign: freshCampaign, jobs });
  } catch (err) {
    return next(err);
  }
});

export default router;
