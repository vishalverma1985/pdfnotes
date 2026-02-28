export async function createRazorpayOrder({ amountPaise, receipt }) {
  return {
    id: `order_mock_${Date.now()}`,
    amount: amountPaise,
    currency: 'INR',
    receipt
  };
}

export async function createRouteTransfer({ razorpayPaymentId, linkedAccountId, amountPaise, reference }) {
  return {
    id: `tr_mock_${Date.now()}_${linkedAccountId}`,
    source: razorpayPaymentId,
    amount: amountPaise,
    reference,
    status: 'processed'
  };
}
