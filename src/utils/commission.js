export function computeItemCommission(pricePaise) {
  if (!Number.isInteger(pricePaise) || pricePaise < 0) {
    throw new Error('pricePaise must be a non-negative integer');
  }
  const platformFeePaise = Math.floor(pricePaise * 0.1);
  const sellerAmountPaise = pricePaise - platformFeePaise;
  return { pricePaise, platformFeePaise, sellerAmountPaise };
}

export function computeOrderTotals(items) {
  const grossAmountPaise = items.reduce((sum, i) => sum + i.pricePaise, 0);
  const platformAmountPaise = items.reduce((sum, i) => sum + i.platformFeePaise, 0);
  const sellerTotalPaise = items.reduce((sum, i) => sum + i.sellerAmountPaise, 0);
  return { grossAmountPaise, platformAmountPaise, sellerTotalPaise };
}
