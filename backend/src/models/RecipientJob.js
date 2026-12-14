import mongoose from 'mongoose';

const recipientJobSchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
      index: true,
    },
    rowNumber: { type: Number, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    computedFontSize: { type: Number, default: null },
    status: {
      type: String,
      enum: ['pending', 'processing', 'sent', 'failed'],
      default: 'pending',
      index: true,
    },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: '' },
    messageId: { type: String, default: '' },
    previewUrl: { type: String, default: '' },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

recipientJobSchema.index({ campaignId: 1, status: 1, rowNumber: 1 });

export const RecipientJob = mongoose.model('RecipientJob', recipientJobSchema);
