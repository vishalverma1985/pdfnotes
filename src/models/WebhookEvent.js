import mongoose from 'mongoose';

const WebhookEventSchema = new mongoose.Schema(
  {
    provider: { type: String, default: 'razorpay' },
    eventId: { type: String, required: true },
    eventType: { type: String, required: true },
    payloadHash: { type: String },
    processed: { type: Boolean, default: false },
    processedAt: { type: Date }
  },
  { timestamps: true }
);

WebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

export const WebhookEvent = mongoose.model('WebhookEvent', WebhookEventSchema);
