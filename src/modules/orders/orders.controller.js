import { Product } from '../../models/Product.js';
import { Order } from '../../models/Order.js';
import { computeItemCommission, computeOrderTotals } from '../../utils/commission.js';
import { createRazorpayOrder } from '../../services/payment.service.js';

export async function createOrder(req, res) {
  const { productIds = [] } = req.body;
  if (!Array.isArray(productIds) || productIds.length === 0) {
    return res.status(400).json({ message: 'productIds is required' });
  }

  const products = await Product.find({ _id: { $in: productIds }, isDeleted: false, isPublished: true });
  if (products.length !== productIds.length) {
    return res.status(400).json({ message: 'Some products are unavailable' });
  }

  const items = products.map((p) => {
    const c = computeItemCommission(p.pricePaise);
    return {
      productId: p._id,
      sellerId: p.sellerId,
      pricePaise: c.pricePaise,
      platformFeePaise: c.platformFeePaise,
      sellerAmountPaise: c.sellerAmountPaise
    };
  });

  const totals = computeOrderTotals(items);
  const order = await Order.create({
    buyerId: req.user.id,
    items,
    ...totals,
    status: 'payment_pending'
  });

  const rpOrder = await createRazorpayOrder({
    amountPaise: totals.grossAmountPaise,
    receipt: String(order._id)
  });

  order.razorpayOrderId = rpOrder.id;
  await order.save();

  return res.status(201).json({
    orderId: order._id,
    razorpayOrderId: rpOrder.id,
    amountPaise: totals.grossAmountPaise,
    currency: 'INR'
  });
}
