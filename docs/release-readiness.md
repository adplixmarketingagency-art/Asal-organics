# Release readiness — November 30, 2026

The release candidate passed isolated tests, typecheck and the actual Cloudflare
production build. Live sales remain gated by account, product and operational
requirements. Deployment of the fixes and activation of real payments are
separate operations. The current storefront design and previously requested
shopping changes are preserved.

## Verified engineering checks

| Check | Evidence |
| --- | --- |
| Application tests | 258 total: 256 passed, 0 failed, 2 optional PostgreSQL skips |
| Typecheck | Passed with the patched dependency tree |
| Cloudflare build | Actual Next/OpenNext production build passed |
| Custom Worker | Guard, scheduler and named exports preserved in prebundle |
| Compiled environment | Empty; no local credentials compiled into the release |
| Build export | Bounded export verified after sandbox shutdown |
| Actual-Worker SEO / no-bundle proof | Passed: 29 local SEO requests, payment config, auth denials, body guard and exact no-bundle output |
| D1 migration 0004 | Applied remotely after backup; schema/trigger/uniqueness verified |
| Historical data | Zero orders/outbox rows before and after; no backfill |
| Brevo template #1 | Active; sender, variables and Delivery label match configuration |
| New automatic email delivery | Not yet verified; no new email sent |

Tests/builds used Node 24.22.3, Next 16.4.5 and OpenNext Cloudflare 1.20.19 in a
no-NIC Linux VM with isolated loopback, an empty allowlisted environment,
read-only inputs/toolchain, scratch-only writes and explicit resource/wall limits.
Evidence was promoted through bounded no-follow descriptor operations after
confirmed descendant termination and host shutdown. The older root
`node_modules` tree was not used as release evidence. Only documentation changed
after the validated source snapshot; publication must verify executable-source
hashes against that snapshot.

The compiled-Worker check completed in isolated run
`20261130-180118-prebuiltqa-seo-91e888f1`. The first attempt exposed an
assets-only routing error in the disposable Miniflare harness; enabling its user
Worker fallback corrected the harness without changing application source.
The successful run made no external requests, confirmed VM shutdown and proved
Wrangler's dry-run output matches the verified custom Worker exactly (SHA-256
`75129f0b03fd3d62412c4bb29201a9e4235c53ccb7c87c647d3feccba105087d`).

## Prepared fixes

- Shared durable creation budgets protect both payment-order aliases and modes.
- Bounded webhook parsing and an outer Worker body guard run before expensive
  parsing/adapter work; the webhook uses the configured D1 store correctly.
- First saved standard pending-to-paid transitions atomically queue independent
  customer and seller jobs. Duplicate, unpaid and custom requests do not create a
  customer receipt. Existing paid orders are not backfilled.
- Customer emails use validated saved pricing across versions, a frozen payload,
  stable UUID, two-minute fenced leases and at most six attempts within a
  persisted 25-minute safe retry window. Transient D1 errors preserve recovery.
- Owner dashboard status distinguishes provider acceptance and message ID from
  delivery confirmation. Missing seller configuration does not suppress Brevo.
- All catalogue prices include the requested 5% GST, extracted per saved line.
  It is not added twice. A ₹420 listed pack is ₹400 product + ₹20 GST + ₹49
  delivery = ₹469 payable. Historical pricing versions remain intact.

## Scope of the security review

The completed scoped quick source pass used four reconnaissance assignments,
six hunters and one independent final critic. Both report validators passed.
Coverage is eight covered, two blocked, seven deferred and two out of scope, with
no established vulnerability candidate. This is partial coverage, not a security
certification. Deferred areas include recovery/reconciliation, retention,
Access-only logout, seller retry modes, full adapter representation coverage,
browser payment lifecycle and optional PostgreSQL startup/upgrade behavior.

Twelve unrelated operational files were removed from the Git index and `/config/`
ignored, preserving local files. Historical credential classification and any
required rotation remain unresolved; history was not rewritten. The exposed
Razorpay test secret requires rotation. Exclude the unrelated `vibe_images/` asset
and all credentials/private backups from publication. Graphify CLI is unavailable;
existing graph navigation was checked against source but its update is blocked.

## Remaining launch gates

1. Complete required food-label declarations and owner catalogue/tax/final-total
   approvals. `readyForSale`, `CATALOGUE_APPROVED` and
   `PURCHASE_TOTAL_APPROVED` remain false pending those facts.
2. Activate Razorpay Live Mode, configure capture/settlements, rotate the exposed
   test secret and install the matching live keys securely on Cloudflare.
3. Configure the Live Mode `payment.captured` webhook and matching
   `RAZORPAY_WEBHOOK_SECRET`. That secret name was absent at the checkpoint.
4. Configure seller Resend credentials, verified sender and nominated recipient:
   `RESEND_API_KEY`, `SELLER_ORDER_FROM_EMAIL`, `SELLER_ORDER_EMAIL`.
5. Verify the five-minute scheduler and a cron secret of at least 32 characters.
   Exercise a synthetic saved-paid-order acknowledgement in isolated staging
   with an authorized recipient and observe provider delivered/bounced evidence.
   Ordinary sandbox payments deliberately do not test this queue.
6. Coordinate deliberate live-mode activation only after the preceding checks,
   then observe a controlled real order, webhook, both notification channels,
   settlement and refund path. Retain a payment stop and reconciliation procedure.

## Publication and rollback

Publish only the reviewed source commit and verified custom Worker artifact with
its assets, routes, D1 binding, cron and compatibility flags. Use trusted Wrangler
with explicit no-bundle config, no environment-file loading and preserved runtime
vars/secrets; first pass its offline dry-run. Avoid reinstalling/rebuilding through
the normal deployment script after artifact validation. Record the source commit,
version/deployment identifiers and effective payment configuration externally.

The prior 100% Worker version is
`76da5e40-2880-4228-9b9d-4ab59cd4fee2`, deployment
`7cd3f41c-7026-4301-a34f-b1dfd212fbf9`. Keep it available for runtime rollback;
retain the additive D1 migration and all order data. Private backups, validation
manifests, evidence and the release receipt are outside Git under the operator's
release directory. Formal source audit artifacts remain at
`/Users/suganthanpraba/security-audit-skill/Asal/run-5/`.
