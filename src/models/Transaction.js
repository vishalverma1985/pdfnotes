import mongoose from 'mongoose';

const TransactionSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    type: { type: String, enum: ['payment', 'transfer', 'commission', 'refund', 'reversal'], required: true },
    amountPaise: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    razorpayEntityId: { type: String },
    status: { type: String, enum: ['pending', 'success', 'failed'], default: 'pending' },
    errorCode: { type: String },
    errorDescription: { type: String },
    meta: { type: mongoose.Schema.Types.Mixed }
  },
  { timestamps: true }
);

TransactionSchema.index({ orderId: 1, type: 1 });
TransactionSchema.index({ sellerId: 1, createdAt: -1 });
TransactionSchema.index({ type: 1, status: 1, createdAt: -1 });

export const Transaction = mongoose.model('Transaction', TransactionSchema);
