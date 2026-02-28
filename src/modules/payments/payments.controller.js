import crypto from 'crypto';
import { Order } from '../../models/Order.js';
import { Transaction } from '../../models/Transaction.js';
import { WebhookEvent } from '../../models/WebhookEvent.js';
import { env } from '../../config/env.js';
import { verifyRazorpayWebhookSignature } from '../../utils/webhook.js';
import { processOrderTransfer } from '../../jobs/transfer.processor.js';

export async function razorpayWebhook(req, res) {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody || '';

  if (!verifyRazorpayWebhookSignature(rawBody, signature, env.razorpayWebhookSecret)) {
    return res.status(400).send('invalid signature');
  }

  const event = req.body;
  const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');

  try {
    await WebhookEvent.create({
      provider: 'razorpay',
      eventId: event?.payload?.payment?.entity?.id || event?.id,
      eventType: event.event,
      payloadHash,
      processed: false
    });
  } catch {
    return res.status(200).send('duplicate ignored');
  }

  if (event.event === 'payment.captured') {
    const payment = event.payload.payment.entity;
    const order = await Order.findOne({ razorpayOrderId: payment.order_id });
    if (!order) return res.status(200).send('order not found');

    order.status = 'paid';
    order.razorpayPaymentId = payment.id;
    order.paidAt = new Date();
    await order.save();

    await Transaction.create({
      orderId: order._id,
      buyerId: order.buyerId,
      type: 'payment',
      amountPaise: order.grossAmountPaise,
      razorpayEntityId: payment.id,
      status: 'success',
      meta: { order_id: payment.order_id }
    });

    await processOrderTransfer(order._id);
  }

  return res.status(200).send('ok');
}
