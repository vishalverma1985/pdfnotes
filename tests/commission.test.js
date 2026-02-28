import test from 'node:test';
import assert from 'node:assert/strict';
import { computeItemCommission, computeOrderTotals } from '../src/utils/commission.js';

test('computeItemCommission applies 10% floor fee', () => {
  const result = computeItemCommission(49900);
  assert.deepEqual(result, {
    pricePaise: 49900,
    platformFeePaise: 4990,
    sellerAmountPaise: 44910
  });
});

test('computeOrderTotals sums item fields', () => {
  const totals = computeOrderTotals([
    { pricePaise: 1000, platformFeePaise: 100, sellerAmountPaise: 900 },
    { pricePaise: 1500, platformFeePaise: 150, sellerAmountPaise: 1350 }
  ]);

  assert.deepEqual(totals, {
    grossAmountPaise: 2500,
    platformAmountPaise: 250,
    sellerTotalPaise: 2250
  });
});
