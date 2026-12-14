import mongoose from 'mongoose';

const campaignSchema = new mongoose.Schema(
  {
    templateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Template',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    sourceType: {
      type: String,
      enum: ['file_upload', 'google_sheet_url'],
      default: 'file_upload',
    },
    sourceName: { type: String, default: '' },
    outputFormat: {
      type: String,
      enum: ['pdf', 'png'],
      default: 'pdf',
    },
    senderName: { type: String, trim: true, default: '' },
    senderEmail: { type: String, trim: true, lowercase: true, default: '' },
    emailSubject: {
      type: String,
      default: 'Your Certificate — {{name}}',
    },
    emailBodyHtml: {
      type: String,
      default:
        '<p>Hi <strong>{{name}}</strong>,</p><p>Congratulations! Please find your personalized certificate attached.</p><p>Best regards,<br/>Certify Team</p>',
    },
    status: {
      type: String,
      enum: ['draft', 'queued', 'sending', 'completed', 'completed_with_errors', 'failed'],
      default: 'queued',
      index: true,
    },
    stats: {
      total: { type: Number, default: 0 },
      pending: { type: Number, default: 0 },
      processing: { type: Number, default: 0 },
      sent: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
    },
    transportMode: {
      type: String,
      enum: ['configured_smtp', 'ethereal_test'],
      default: 'configured_smtp',
    },
    reportStatus: {
      enabled: { type: Boolean, default: false },
      recipientEmail: { type: String, trim: true, lowercase: true, default: '' },
      status: {
        type: String,
        enum: ['not_requested', 'pending', 'sending', 'sent', 'failed'],
        default: 'not_requested',
      },
      sentAt: { type: Date, default: null },
      lastError: { type: String, default: '' },
      previewUrl: { type: String, default: '' },
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Campaign = mongoose.model('Campaign', campaignSchema);
