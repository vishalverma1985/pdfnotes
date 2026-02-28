import { Order } from '../models/Order.js';
import { SellerAccount } from '../models/SellerAccount.js';
import { Transaction } from '../models/Transaction.js';
import { createRouteTransfer } from '../services/payment.service.js';

export async function processOrderTransfer(orderId) {
  const order = await Order.findById(orderId);
  if (!order) throw new Error('Order not found');

  const grouped = new Map();
  for (const item of order.items) {
    const key = String(item.sellerId);
    grouped.set(key, (grouped.get(key) || 0) + item.sellerAmountPaise);
  }

  let allSuccess = true;
  for (const [sellerId, amountPaise] of grouped.entries()) {
    const sellerAccount = await SellerAccount.findOne({ userId: sellerId, payoutEnabled: true });
    if (!sellerAccount) {
      allSuccess = false;
      await Transaction.create({
        orderId: order._id,
        sellerId,
        type: 'transfer',
        amountPaise,
        status: 'failed',
        errorDescription: 'Seller payout account not ready'
      });
      continue;
    }

    const transfer = await createRouteTransfer({
      razorpayPaymentId: order.razorpayPaymentId,
      linkedAccountId: sellerAccount.razorpayAccountId,
      amountPaise,
      reference: `${order._id}:${sellerId}`
    });

    await Transaction.create({
      orderId: order._id,
      sellerId,
      type: 'transfer',
      amountPaise,
      razorpayEntityId: transfer.id,
      status: 'success',
      meta: { reference: transfer.reference }
    });
  }

  order.status = allSuccess ? 'fulfilled' : 'transfer_partial';
  if (allSuccess) order.fulfillmentAt = new Date();
  await order.save();
  return order;
}
