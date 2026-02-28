import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { verifyRazorpayWebhookSignature } from '../src/utils/webhook.js';

test('verifyRazorpayWebhookSignature validates expected signature', () => {
  const rawBody = JSON.stringify({ event: 'payment.captured' });
  const secret = 'abc123';
  const signature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  assert.equal(verifyRazorpayWebhookSignature(rawBody, signature, secret), true);
  assert.equal(verifyRazorpayWebhookSignature(rawBody, 'invalid', secret), false);
});
