# Razorpay Standard Checkout

## Live activation — 1 December 2026

The owner explicitly approved all launch requirements, catalogue prices and
checkout totals and instructed activation of real payments. Production source
configuration now selects live mode with catalogue/final-total approvals and
records the owner's food-label approval. This is owner attestation, not an
independent certification; see `food-label-review.md`.

Matching live credentials are provisioned as Cloudflare Worker secrets, never
compiled into assets or committed. The existing live `payment.captured` webhook
and D1 store remain in use. Local sandbox credentials remain local. Historical
test-mode deployment instructions and checkpoints below describe earlier states;
the release receipt records the observed result of this activation. No real
charge is required to publish the configuration.

The verified release was promoted at 00:39 IST on 1 December 2026:

- Worker version: `27a6b79d-93ef-4d4c-85bb-525dbdf3a51e`, at 100% traffic.
- Public payment configuration returned `{"enabled":true,"mode":"live"}`.
- Storefront, product page and checkout returned HTTP 200.
- The webhook rejected an unsigned request and accepted the configured HMAC
  before rejecting a missing event ID; neither check processed an event.
- 256 tests passed, two optional PostgreSQL tests were skipped, and isolated
  type checking and the Next.js/OpenNext production build passed.
- No order, charge or acknowledgement email was created by release verification.
  Brevo customer acknowledgement secrets and the scheduled handler were retained;
  delivery after a real saved paid order remains unverified. Seller alerts still
  require the separate Resend configuration.

Next.js App Router endpoints use the official Node SDK on the server and Razorpay's hosted Standard Checkout in the browser. No secret is sent to the client. Existing payment routes share the same implementation; no new database tables were added.

## Local sandbox

1. Use Node.js 24.22.3 (see `.node-version`) and run `npm ci` in the approved validation environment.
2. Copy `.env.example` to `.env` if a local file does not already exist. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `PAYMENT_MODE=test`, and `PAYMENTS_ENABLED=true` with your test credentials. `.env` is ignored by Git. Never use a public prefix for the secret.
3. `NEXT_PUBLIC_RAZORPAY_KEY_ID` may contain the public ID only. Checkout deliberately uses the key ID returned by the server, avoiding stale build-time keys.
4. Start `npm run dev -- --port 3101` and open `http://localhost:3101`.
5. Add a product with a confirmed unit, proceed through the bag, enter synthetic contact/address details, review, then choose **Pay with Razorpay · Test mode**.
6. Use Razorpay's documented sandbox payment methods. Configure automatic capture in the Razorpay dashboard; an `authorized` payment returns 409 until captured. Do not use real payment details.

Sandbox uses the displayed total: GST-inclusive items subtotal plus ₹49
delivery (delivery GST included). All catalogue products use the owner's configured
5% included-GST rate. Checkout shows the product amount before GST, the included
GST, delivery and the unchanged total; it never adds GST twice. This configuration
does not independently verify the legal classification of each product.
Test checkout creates a real **test-mode Razorpay
order**, but no merchant database order or fulfilment request. A signed, expiring
server-issued reference binds the full amount, order ID, currency and mode without
storing customer information. Successful test verification keeps the bag unchanged.

## Endpoint contracts

All responses are `Cache-Control: no-store`. POST requests require JSON, at most 16 KiB, and same-origin requests when an Origin header is present.

- `GET /api/payments/config` → `{ enabled, mode }` only.
- `POST /api/create-order` (also `/api/payments/create-order`): accepts the existing checkout payload `{ items: [{ productId, quantity }], customer }`. See `docs/checkout.md` for the customer shape. Optional `amount` must be integer paise ≥100 and exactly match current catalogue pricing; optional `currency` must be `INR`. Client prices and receipts are not trusted.
- Create response: `{ order_id, amount, currency, key_id, orderToken, mode }`. The server generates the receipt and calls Razorpay's Orders API. No key secret is returned.
- `POST /api/verify-payment` (also `/api/payments/verify`): accepts `{ razorpay_order_id, razorpay_payment_id, razorpay_signature, orderToken }`. Send all three callback fields **and** the unchanged token from create-order.
- Verification validates the signed reference (24-hour expiry), computes HMAC-SHA256 of the trusted server order ID + `|` + payment ID, and uses a timing-safe comparison. It also fetches the payment and requires matching order, amount, currency and `captured` status.
- Success response: `{ ok: true, mode, order_id, payment_id, orderPlaced }`. `orderPlaced` is false in sandbox.

Errors: malformed/missing fields, forged amount or mismatched signature → 400; bad customer/bag → 422; provider authentication → 401; provider/service errors → 500; disabled payments → 503; uncaptured payment or order-state conflict → 409. A signature failure never marks an order paid.

The UI handles script failures, request timeouts, cancellation, `payment.failed`, duplicate clicks and verification retries. After an ambiguous verification failure, retry **verification**, not payment. Confirmation state is in memory; do not refresh or navigate away while pending. For a live payment interrupted by navigation, reconcile through webhooks/provider records.

## Verification

```sh
npm test
npm run typecheck
npm run build:cloudflare # local build only, does not deploy
```

Unit tests inject a fake provider and existing order-store adapter. They cover amount tampering, missing units, malformed requests, signatures, token tampering/expiry, provider errors, capture checks and live order-state conflicts. They do not charge money or require a database. Complete one successful sandbox payment manually to verify the provider callback end to end; also test dismissal, failure, failed-verification retry, and edits in another tab.

## Before accepting real payments

Live mode remains fail-closed unless **all** of these are configured:
`PAYMENTS_ENABLED=true`, `PAYMENT_MODE=live`, matching live keys,
`CATALOGUE_APPROVED=true`, `PURCHASE_TOTAL_APPROVED=true`,
`RAZORPAY_WEBHOOK_SECRET`, a completed food-label review, and durable order storage.
The Cloudflare deployment selects `ORDER_STORAGE=d1` with the `ASAL_DB` binding;
it does **not** need a PostgreSQL `DATABASE_URL`. PostgreSQL remains an alternative
when D1 is not selected. The D1 binding and schema must actually exist: the mode
flag alone does not provision or validate the database.

The flags are not substitutes for implementation. Before enabling them:

- Confirm inventory, delivery eligibility, GST registration, each product's tax
  classification and the final payable total. All listed product prices now include
  the owner-requested 5% GST; the extracted breakdown and ₹49 delivery are calculated
  on the server. Pending label review still blocks all live sales. Do not set a
  review flag without publishing and approving the applicable label details.
- Configure the selected order store. For this deployment, verify `ASAL_DB` points
  to `asal-orders` and apply migrations through `0004_customer_acknowledgements.sql`
  before deploying the new acknowledgement runtime. Live creation saves the
  immutable pending snapshot before contacting Razorpay and attaches the returned
  provider order. Verification uses that snapshot, not current browser data.
- Shared durable rate limits cover both create-order aliases and payment modes before order/provider creation (10 per trusted client IP and 100 globally per 15 minutes). Creation idempotency, inventory handling and reconciliation for interrupted/expired checkouts remain separate operational concerns; a rate limit is not an inventory reservation.
- Set a public HTTPS webhook at `/api/webhooks/razorpay` for `payment.captured`, with a separate webhook secret. It is disabled in sandbox. Live events validate the raw-body signature, fetch the provider payment and compare its amount/order/currency. Payment updates and the existing notification-outbox insertion are transactionally idempotent; failed processing is retryable.
- Configure automatic capture and complete Razorpay business activation, required store policies and support details.
- Rotate any credentials shared in chat. Do not commit `.env`, `.dev.vars`, secret configuration or logs.

## Cloudflare deployment

`wrangler.jsonc` enables **test mode only** and retains the existing **Custom Domain** at `https://asaliyarkaiangadi.in`. Configure `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` as Worker secrets, then run `npm run deploy`. Local `.env` does not provision deployed secrets. To set or rotate them interactively without placing values in shell history:

```sh
npx wrangler secret put RAZORPAY_KEY_ID
npx wrangler secret put RAZORPAY_KEY_SECRET
npm run deploy
```

The deployment script builds a temporary source copy using `npm ci`; it excludes
local environment files, credentials and previously generated artifacts. This
staging protects against accidentally bundling local environment values; it is
**not an OS security sandbox** for dependency/build execution. It verifies that
OpenNext's compiled environment contains no local values before uploading,
preserves Worker secrets, and removes the temporary copy afterward. Use Node.js
24.22.3 for this release. Runtime `key_id` comes from the create-order response, so no public
key needs to be compiled into the browser bundle. The script does not run tests,
type checking or remote migrations: those are separate release steps.

After deployment, `GET /api/payments/config` should return `{"enabled":true,"mode":"test"}`. Add a product and complete the sandbox test steps above on the deployed domain. Set `PAYMENTS_ENABLED=false` in `wrangler.jsonc` and redeploy to disable checkout. Never switch to live keys until the launch checklist is complete.

**Build precaution:** Next standalone builds copy `.env` into server output, and OpenNext compiles `.env*` values into its server-side `cloudflare/next-env.mjs`. These are not browser assets, but they must not be used to ship local credentials. `npm run deploy` handles this isolation. Do not manually upload local `.next` or `.open-next` artifacts from development or preview builds.

## Seller notifications

The order store inserts one `seller_order_paid` notification-outbox row on the first successful paid transition. The protected `/admin/orders` owner desk now lists stored orders, customer/item details, fulfilment history and notification status. A Resend email outbox processor runs through a Cloudflare cron every five minutes when configured. Optional browser alerts work while the dashboard is open. WhatsApp and closed-browser push are not implemented. See [Owner desk setup](admin-orders.md) for required owner login, database and email configuration. No email is sent without an explicitly configured recipient and sender. Fulfilment and notifications rely on verified server records, never the browser success screen.

Reference: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/

## Release checkpoint — November 30, 2026

The current sanitized release tree passed 256 tests with no failures; two optional
PostgreSQL integration tests were skipped. Typecheck, the actual OpenNext
Cloudflare production build, the custom Worker prebundle and bounded export
passed in an isolated no-network VM. The patched release uses Node 24.22.3,
Next 16.4.5 and OpenNext Cloudflare 1.20.19. Local actual-Worker SEO and no-bundle
publication verification are pending at this checkpoint. The earlier SEO attempt
used production DNS and failed in the network-isolated VM; it was not an SEO pass.

Remote D1 migration `0004_customer_acknowledgements.sql` was applied after backup.
The provider-message column, pending-to-paid trigger and unique order/kind
constraint were verified. Before and after counts were zero orders, zero outbox
rows and zero customer jobs; no historical receipt was backfilled or sent.
The additive migration remains compatible with runtime rollback.

The scoped quick source audit completed six hunter assignments and one final
critic. Its ledger records eight covered units, two blocked, seven deferred and
two out of scope, with no established vulnerability candidate. Report validators
passed. This is partial coverage, not comprehensive security certification.
Deferred work includes payment recovery/reconciliation, retention, Access-only
logout, seller retry modes, full adapter representation coverage, browser payment
lifecycle and optional PostgreSQL startup/upgrade modes. Runtime regressions do
not replace those reviews.

The release preserves the storefront design, quantity controls, pack defaults,
Instagram placement and existing payment activation gates. Publication status,
source commit, Worker version and rollback identifiers are recorded separately
by the release operator. Publishing the fixes does not activate live payments.

## Remaining steps to accept real payments

1. **Approve products and pricing.** Complete the applicable food-label details in
   `src/content/food-labels.ts`, confirm inventory and delivery coverage, and
   approve the catalogue, tax treatment and final payable total. The current
   `readyForSale`, `CATALOGUE_APPROVED` and `PURCHASE_TOTAL_APPROVED` gates remain
   false. A flag cannot replace missing declarations or an owner's review.
2. **Activate Razorpay Live Mode.** Confirm account/business activation,
   settlement details, enabled payment methods and automatic capture. Rotate the
   test secret previously shared in chat. Store the matching live key pair as
   Cloudflare Worker secrets; never put replacements in chat or browser code.
3. **Configure the captured-payment webhook.** In Razorpay Live Mode set
   `https://asaliyarkaiangadi.in/api/webhooks/razorpay`, subscribe to
   `payment.captured`, and store the same distinct webhook secret as
   `RAZORPAY_WEBHOOK_SECRET` on the Worker. That secret name was absent at the
   November 30 configuration checkpoint. The endpoint intentionally rejects
   sandbox mode. D1 is the intended order store; do not add a dummy PostgreSQL URL.
4. **Coordinate activation.** Only after those reviews and credentials are
   complete, set `PAYMENT_MODE=live` and the two approved catalogue/total flags,
   publish the completed label review and deploy. Preserve `ORDER_STORAGE=d1` and
   `ASAL_DB`. Observe one authorized real payment, saved paid order, webhook,
   acknowledgement, settlement and refund path. Keep `PAYMENTS_ENABLED=false`
   available as the emergency stop and define interrupted-payment reconciliation.

The current expected public payment configuration is
`{"enabled":true,"mode":"test"}`. The user reported completing a sandbox test;
this is not evidence of live account activation. Sandbox checkout deliberately
saves no fulfilment order or notification job and leaves the bag unchanged.

## Acknowledgements and seller alerts

Customer acknowledgements use Brevo template #1. The read-only November 30
provider check confirmed it active with the configured sender, required variables
and aligned Delivery label. All five Brevo secret names and the notification cron
secret exist on the Worker. Names alone do not prove the values are correct.
Customer queue regressions and the D1 migration passed; no new email was sent.
The earlier owner-approved sample was reported delivered on November 23, but the
new automatic saved-paid-order delivery still needs an authorized staging check
and a provider delivered/bounced event. Acceptance is not inbox confirmation.

Seller alerts remain a separate Resend channel. The names `RESEND_API_KEY`,
`SELLER_ORDER_EMAIL` and `SELLER_ORDER_FROM_EMAIL` were absent from the observed
Worker secret list. Configure an owned verified sender and nominated seller
recipient before relying on those alerts. Customer processing is independent of
missing seller configuration. The five-minute scheduled processor requires a
`NOTIFICATION_CRON_SECRET` of at least 32 characters. See `emails/README.md` for
frozen delivery, lease, retry and provider-idempotency constraints.

## Publishing this validated artifact

The normal `npm run deploy` command rebuilds from a sanitized copy; it does not
run tests, typecheck or migrations and does not reuse the verified output. The
release operator can instead publish the already validated custom Worker bundle
with the trusted official Wrangler CLI, a separately reviewed no-bundle config,
`--env-file /dev/null` and `--keep-vars`. First prove that exact artifact/config
with an offline dry-run. Preserve the custom outer request guard, scheduled
handler, assets, D1 binding, routes, compatibility flags and named Worker exports.
Do not upload `.open-next/worker.js` directly or a development output containing
compiled environment values. A push to `main` is also a release action and may
trigger the connected build pipeline.

Operator references:

- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/d1/reference/migrations/
- https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/
- https://razorpay.com/docs/payments/dashboard/account-settings/webhooks/
- https://razorpay.com/docs/payments/payments/capture-settings/
