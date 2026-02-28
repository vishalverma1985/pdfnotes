import mongoose from 'mongoose';

const OrderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pricePaise: { type: Number, required: true },
    platformFeePaise: { type: Number, required: true },
    sellerAmountPaise: { type: Number, required: true }
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [OrderItemSchema], required: true },
    grossAmountPaise: { type: Number, required: true },
    platformAmountPaise: { type: Number, required: true },
    sellerTotalPaise: { type: Number, required: true },
    status: {
      type: String,
      enum: ['created', 'payment_pending', 'paid', 'fulfilled', 'payment_failed', 'refunded', 'transfer_partial'],
      default: 'created'
    },
    razorpayOrderId: { type: String, sparse: true, unique: true },
    razorpayPaymentId: { type: String },
    paidAt: { type: Date },
    fulfillmentAt: { type: Date }
  },
  { timestamps: true }
);

OrderSchema.index({ buyerId: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });

export const Order = mongoose.model('Order', OrderSchema);
