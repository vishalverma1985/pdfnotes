import mongoose from 'mongoose';

const SellerAccountSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    razorpayAccountId: { type: String, required: true, unique: true },
    kycStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    payoutEnabled: { type: Boolean, default: false },
    bankMasked: { type: String },
    contactEmail: { type: String }
  },
  { timestamps: true }
);

SellerAccountSchema.index({ kycStatus: 1, payoutEnabled: 1 });

export const SellerAccount = mongoose.model('SellerAccount', SellerAccountSchema);
