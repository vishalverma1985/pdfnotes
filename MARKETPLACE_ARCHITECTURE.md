# MERN Marketplace + Razorpay Route (10% Commission) Implementation Blueprint (v2)

This revision is implementation-oriented and adds concrete API contracts, state transitions, worker pattern, and production folder structure for a startup team to execute quickly.

## [1. Startup Architecture Vision]

Build a **digital marketplace for PDFs/handwritten notes** with three roles:
- **Buyer**: discovers and purchases documents.
- **Seller**: uploads products and receives 90% payout automatically.
- **Admin**: monitors commission, payout health, fraud signals, and disputes.

### Business-critical behavior
- Payment must be **webhook-confirmed** before granting access.
- Platform keeps **10% commission** and sends **90%** to seller linked account via Razorpay Route transfer.
- Product file access is private and time-bound via signed URLs.

### Minimal production topology
- **Frontend**: React + Vite (or Next.js) on Vercel.
- **API**: Express app on Render/Railway.
- **Worker**: separate Node process for transfers/retries (important, even on free tier).
- **DB**: MongoDB Atlas M0.
- **Storage**: Cloudinary private resources or S3 private bucket.
- **Payments**: Razorpay Orders + Route Transfers + Webhooks.

---

## [2. Free Database Recommendation]

### Comparison: MongoDB Atlas M0 vs Free MySQL

| Area | MongoDB Atlas M0 | Free MySQL |
|---|---|---|
| Catalog flexibility | Great for evolving product metadata/tags | Requires migrations for metadata evolution |
| Payment event ingestion | Natural for webhook/event logs | Usually more joins + event tables |
| Time-to-market | Fast with Mongoose + JSON APIs | Good, but schema planning heavier |
| Cost/ops overhead | Very low for early stage | Also low, but relational tuning sooner |
| Analytics | Strong enough with Aggregation Pipeline | Strong SQL capabilities |

### Final recommendation
Use **MongoDB Atlas M0** for v1/v2 startup stage because this workload is event-heavy and document-oriented (products, webhook payloads, transaction logs).

---

## [3. Complete MERN Architecture Flow]

```text
React Client
  -> POST /auth/login
  -> GET /products
  -> POST /orders/create
       Express API
         -> MongoDB: create local Order (status=created)
         -> Razorpay: create order
  <- order payload
  -> Razorpay Checkout
Razorpay
  -> webhook: payment.captured / order.paid
       Express Webhook Handler
         -> verify signature
         -> idempotency check
         -> mark order paid
         -> insert payment Transaction
         -> enqueue transfer job
Worker
  -> create transfer(s) per seller account
  -> insert transfer Transaction(s)
  -> update payout status
Buyer
  -> GET /orders/:orderId/download/:productId
       -> entitlement check
       -> signed URL (short TTL)
```

### Order state machine
- `created` -> `payment_pending` -> `paid` -> `fulfilled`
- failure branches: `payment_failed`, `transfer_partial`, `refunded`

### Why this split (API + worker)
Webhook handlers should ACK quickly. Transfer calls and retries belong in worker queue to avoid timeout + duplicate side effects.

---

## [4. MongoDB Schema Design]

Below are practical fields with data integrity and indexing focus.

### `users`
```js
{
  _id,
  name,
  email,              // unique
  passwordHash,
  role,               // buyer | seller | admin
  isActive,
  lastLoginAt,
  createdAt,
  updatedAt
}
```
Indexes:
- `{ email: 1 }` unique
- `{ role: 1, isActive: 1 }`

### `seller_accounts`
```js
{
  _id,
  userId,             // unique ref users._id
  razorpayAccountId,  // linked account id (acc_...)
  kycStatus,          // pending | verified | rejected
  payoutEnabled,
  bankMasked,
  contactEmail,
  createdAt,
  updatedAt
}
```
Indexes:
- `{ userId: 1 }` unique
- `{ razorpayAccountId: 1 }` unique
- `{ kycStatus: 1, payoutEnabled: 1 }`

### `products`
```js
{
  _id,
  sellerId,
  title,
  slug,
  description,
  category,
  tags: [],
  pricePaise,
  currency: 'INR',
  fileKey,            // private path in Cloudinary/S3
  previewImageUrl,
  isPublished,
  isDeleted,
  deletedAt,
  createdAt,
  updatedAt
}
```
Indexes:
- `{ sellerId: 1, isDeleted: 1, isPublished: 1 }`
- `{ category: 1, pricePaise: 1 }`
- text index: `{ title: 'text', description: 'text', tags: 'text' }`
- `{ slug: 1 }` unique

### `orders`
```js
{
  _id,
  buyerId,
  items: [
    {
      productId,
      sellerId,
      pricePaise,
      platformFeePaise,
      sellerAmountPaise
    }
  ],
  grossAmountPaise,
  platformAmountPaise,
  sellerTotalPaise,
  status,                      // created | payment_pending | paid | fulfilled | payment_failed | refunded
  razorpayOrderId,
  razorpayPaymentId,
  paidAt,
  fulfillmentAt,
  createdAt,
  updatedAt
}
```
Indexes:
- `{ buyerId: 1, createdAt: -1 }`
- `{ razorpayOrderId: 1 }` unique sparse
- `{ status: 1, createdAt: -1 }`

### `transactions`
```js
{
  _id,
  orderId,
  buyerId,
  sellerId,
  type,                        // payment | transfer | commission | refund | reversal
  amountPaise,
  currency,
  razorpayEntityId,
  status,                      // pending | success | failed
  errorCode,
  errorDescription,
  meta,                        // sanitized provider payload
  createdAt,
  updatedAt
}
```
Indexes:
- `{ orderId: 1, type: 1 }`
- `{ sellerId: 1, createdAt: -1 }`
- `{ type: 1, status: 1, createdAt: -1 }`

### `webhook_events` (idempotency)
```js
{
  _id,
  provider: 'razorpay',
  eventId,                     // unique
  eventType,
  payloadHash,
  processed,
  processedAt,
  createdAt
}
```
Indexes:
- `{ provider: 1, eventId: 1 }` unique
- TTL optional for old raw payload references

---

## [5. Authentication & RBAC]

### Auth model
- Password hash: `argon2id` (or bcrypt cost >= 12).
- JWT access token: 15 minutes.
- Refresh token: 7-30 days, rotation on every refresh.
- Revoke refresh tokens on password reset/logout-all.

### Middleware chain
1. `authRequired`
2. `requireRole(...roles)`
3. `validateBody(schema)`
4. `rateLimit(scope)`

### RBAC matrix
- Buyer: read catalog, purchase, own order history/download.
- Seller: manage own products, onboarding, own earnings.
- Admin: dispute tools, payout failure tools, commission analytics.

### Key auth endpoints
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/me`

---

## [6. Product Upload & PDF Security]

### Upload flow (recommended)
1. Seller calls `POST /products/upload-intent` with file metadata.
2. API validates MIME (`application/pdf`), max size, quota, seller status.
3. API returns signed upload URL + expected key.
4. Client uploads directly to storage.
5. Client calls `POST /products` with metadata + `fileKey`.
6. API verifies uploaded object exists and creates product.

### Download protection
`GET /orders/:orderId/download/:productId`
- Check JWT user is buyer.
- Verify `order.buyerId === req.user.id`.
- Verify order is paid/fulfilled.
- Verify product exists in `order.items`.
- Return signed download URL with short TTL (60-180s).

### Additional controls
- Virus/malware scan hook (optional at low scale).
- Watermarking pipeline for previews (optional).
- Audit every download request (ip, ua, orderId).

---

## [7. Razorpay Direct Split Flow]

### A) Seller onboarding (Route)
1. Seller submits legal + bank info.
2. API creates/links Razorpay account.
3. Persist `razorpayAccountId` in `seller_accounts`.
4. Poll/receive KYC status webhook.
5. Enable selling only when `payoutEnabled=true`.

### B) Buyer checkout
1. API receives `productIds[]`.
2. API reloads product prices from DB (never trust client price).
3. API computes fees and creates local order.
4. API creates Razorpay order with `amount = grossAmountPaise`.
5. API returns checkout payload.

### C) Payment confirmation
1. Razorpay sends webhook.
2. API verifies signature against raw body.
3. API deduplicates by event id.
4. API marks order paid and records payment transaction.
5. API enqueues transfer job.

### D) Transfer execution
- Worker groups paid order items by seller.
- For each seller, call Route transfer with aggregated amount.
- Save transfer transaction and status.
- On all success -> order `fulfilled`.
- On partial failure -> order `transfer_partial`, alert admin.

---

## [8. 10% Commission Calculation Logic]

Always use integers in paise.

### Formula (per item)
- `gross = pricePaise`
- `platformFee = Math.floor(gross * 0.10)`
- `sellerAmount = gross - platformFee`

### Formula (order)
- `grossAmountPaise = Σ gross`
- `platformAmountPaise = Σ platformFee`
- `sellerTotalPaise = Σ sellerAmount`

### Example
If product price = `49900` paise (₹499.00):
- Platform = `4990`
- Seller = `44910`

### Implementation rules
- Compute server-side at order creation.
- Snapshot to `orders.items[]` for immutable finance records.
- Never recompute from product table after payment.

---

## [9. Automatic Seller Payout Mechanism]

### Reliable payout pipeline
1. Webhook verifies payment.
2. Add queue job: `transfer_order_{orderId}`.
3. Worker performs transfer calls.
4. Persist success/failure per seller in `transactions`.
5. Retry transient failures (network/5xx) with exponential backoff.
6. Dead-letter permanent failures for admin action.

### Retry policy suggestion
- Attempt 1 immediate
- Attempt 2 after 30s
- Attempt 3 after 2m
- Attempt 4 after 10m
- Then DLQ + alert

### Idempotency keys
Use deterministic transfer references (`orderId:sellerId`) so retries don’t double-pay.

---

## [10. Admin Revenue Tracking]

### Core KPIs
- GMV (`sum orders.grossAmountPaise`)
- Platform revenue (`sum orders.platformAmountPaise`)
- Seller payout success rate
- Refund value + net revenue
- Failed transfer count and aging

### Admin endpoints
- `GET /admin/metrics/overview?from&to`
- `GET /admin/metrics/revenue-series?bucket=day`
- `GET /admin/payouts/failures`
- `GET /admin/transactions?type=commission|transfer|refund`

### Aggregation examples
- Daily commission by date bucket.
- Top sellers by payout amount.
- Conversion funnel: created -> paid -> fulfilled.

---

## [11. Free Hosting Deployment Strategy]

### Recommended startup deployment
- **Frontend**: Vercel
- **API**: Render Web Service
- **Worker**: Render Background Worker (or Railway worker)
- **Database**: MongoDB Atlas M0
- **Storage**: Cloudinary/S3 private

### Environment variable checklist
- `NODE_ENV`
- `PORT`
- `MONGODB_URI`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `STORAGE_PROVIDER`
- `S3_*` or `CLOUDINARY_*`

### Suggested backend folder structure
```text
src/
  app.js
  config/
    env.js
    db.js
    razorpay.js
  modules/
    auth/
    users/
    seller-accounts/
    products/
    orders/
    payments/
    admin/
  models/
    User.js
    SellerAccount.js
    Product.js
    Order.js
    Transaction.js
    WebhookEvent.js
  middleware/
    authRequired.js
    requireRole.js
    validateRequest.js
    rateLimit.js
  services/
    storage.service.js
    payment.service.js
    transfer.service.js
  jobs/
    transfer.processor.js
  webhooks/
    razorpay.webhook.js
  utils/
    logger.js
    crypto.js
```

---

## [12. Scalability Strategy for 10k+ Users]

- Use pagination (`cursor`/`createdAt+_id`) for products/orders.
- Cache catalog query responses for hot categories.
- Separate read-heavy endpoints from write-heavy payment endpoints.
- Keep APIs stateless to enable horizontal scaling.
- Process transfers asynchronously with queue + worker.
- Add reconciliation cron (daily compare orders/payments/transfers).

### Performance targets
- Read p95 < 300ms (catalog/order-history)
- Webhook ACK < 2 seconds
- Transfer success > 99% with retries

---

## [13. Security Best Practices]

- Verify Razorpay webhook signatures using **raw body**.
- Enforce strict schema validation on every POST/PATCH.
- Use `helmet`, strict CORS allowlist, and API rate limits.
- Store secrets only in environment variables.
- Apply least-privilege IAM for storage/database credentials.
- Log payment and admin actions with immutable audit trail.
- Soft-delete products; never mutate historical finance snapshots.
- Monitor suspicious behavior (rapid downloads/login attempts).

### Webhook handler pseudo-code (reference)
```js
if (!verifySignature(rawBody, headerSig, process.env.RAZORPAY_WEBHOOK_SECRET)) {
  return res.status(400).send('invalid signature');
}

if (alreadyProcessed(event.id)) {
  return res.status(200).send('duplicate ignored');
}

markEventProcessing(event.id);

if (event.type === 'payment.captured') {
  // update order, insert payment transaction, enqueue transfer job
}

return res.status(200).send('ok');
```

---

## Appendix: Practical API Contract Examples

### `POST /orders/create`
**Request**
```json
{ "productIds": ["p1", "p2"] }
```

**Response**
```json
{
  "orderId": "ord_local_123",
  "razorpayOrderId": "order_abc",
  "amountPaise": 129900,
  "currency": "INR",
  "key": "rzp_test_xxx"
}
```

### `POST /webhooks/razorpay`
- Content-Type: `application/json`
- Header: `X-Razorpay-Signature`
- Must use raw body parser for signature verification.

