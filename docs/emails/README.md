# Asal customer order email

## What is ready

- `asal-order-received.html`: an HTML template for Brevo's native template editor.
- `asal-order-received.txt`: the equivalent plain-text content.
- `asal-order-received.example.json`: **synthetic preview data**, not an order or
  recipient list. Use it as the `params` object when sending a native template
  (`templateId`) to the owner's nominated test recipient through the transactional
  email API. Brevo's separate template `sendTest` operation does not accept `params`.

The exact Asal link-preview banner is reused through its public HTTPS URL:
`https://asaliyarkaiangadi.in/images/asal-social.png`. The email is readable without
images. Its layout uses email tables and inline styles rather than website CSS,
JavaScript, web fonts or an image-only receipt.

The prepared runtime integration queues a customer acknowledgement atomically
when a saved **standard** order first changes from pending to paid. It uses the
saved customer, line items, pricing version and final amount; it never trusts a
browser success screen or today's catalogue. Unpaid custom requests and sandbox
payments that are not saved do not enqueue an acknowledgement.

**Release checkpoint — November 30, 2026:** the current integration passed its
isolated unit/D1 regression suite, typecheck and actual Cloudflare production
build. Migration `0004_customer_acknowledgements.sql` was applied remotely and its
column, paid-order trigger and unique order/kind constraint were verified. There
were zero orders and zero outbox rows before and after; no historical receipt was
queued. These checks do not prove automatic provider delivery. Record publication
and the first authorized acknowledgement delivery separately.

## Connection status — November 23, 2026

The owner verified the AKFOODPRODUCTS Brevo account and authorized a restricted
transactional-email API key. API authentication was verified by listing templates.
The key is stored as `BREVO_API_KEY` on the existing `asal-organics` Cloudflare
Worker, not in source control. Local connection configuration is in the
Git-ignored `.env.brevo.local` with owner-only file permissions.

Native template **#1**, **Asal — Order received**, was created and read back through
the API. Its banner and variable placeholders are preserved. After the owner
approved DNS authentication, `asaliyarkaiangadi.in` was authenticated and the sender
**Asal Iyarkai Angadi <orders@asaliyarkaiangadi.in>** was added and verified.
Replies go to the existing Gmail inbox, `akfoodproducts2025@gmail.com`. The sender
is sending-only; no mailbox or incoming MX service was purchased or configured.

The owner approved the Brevo verification TXT, two DNS-only DKIM CNAMEs, and one
DMARC TXT record. Brevo's checker required the `rua` reporting address; the owner
then explicitly approved aggregate authentication reports going to Brevo:
`v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com`. This is a non-enforcing policy,
not a claim that spoofed mail is rejected. Existing website and Google
verification records were preserved.

The Worker also stores `BREVO_ORDER_TEMPLATE_ID`, `BREVO_FROM_EMAIL` and
`BREVO_FROM_NAME`, plus `BREVO_REPLY_TO_EMAIL`. At that checkpoint no automatic
sending code consumed these. Template #1 was **active in Brevo** for testing;
the new customer queue is described above. The restricted key does not have
permission to list senders through `/senders`; sender verification was checked
directly in the logged-in Brevo UI without broadening key access.

At the owner's request, one clearly labeled sample email was sent to
`suganthanp2663@gmail.com` using template #1 with `params.isSample=true`.
Brevo's event report confirmed **delivered** on November 23, 2026. The subject and
body state that no real order or payment occurred. The order data was synthetic;
no customer-order record or payment was created. This proves this sample reached
the destination mail server, not that every future message will reach the inbox
or that Gmail/Outlook rendering is fully verified.

## Set up in Brevo

1. Create/sign in to the owner's Brevo account and complete any required
   transactional-sending activation.
2. Add and verify an owned sender email, and authenticate its domain with Brevo's
   DNS instructions. Do not invent an address on a domain without a working inbox.
3. Create a transactional template named **Asal — Order received**. Use its HTML
   editor to import `asal-order-received.html` without stripping template tags.
4. Set the subject to **Asal · Order received — {{ params.receipt }}** and sender
   name to **Asal Iyarkai Angadi**. Add the text equivalent where supported.
5. Preview with the synthetic example, and note the resulting template ID.
6. Connect the server-side integration separately, then test only with the owner's
   nominated test recipient before enabling real customers.

Brevo's native templates resolve `{{ params.* }}`, `{% for ... %}`, and
`{% if ... %}`. Sending this file as raw inline `htmlContent` without rendering it
first is not the same as sending a native template with `templateId` and `params`.
Keep default variable autoescaping enabled; never add `safe` or `autoescape off`
around customer text.

## Parameter contract

The example defines the template parameters. In the prepared integration:

- `receipt`, `orderDate` and `customer` come from the saved, verified paid order.
  Format the date in `Asia/Kolkata`; `orderDate` does not include the `IST` suffix
  because the template supplies it.
- `items` are saved order line items, not the current catalogue or browser cart.
  `lineTotal` is the stored unit amount times the saved quantity, formatted in INR.
- `itemsSubtotal`, `deliveryTotal`, `orderTotal` and `oilGst` are formatted stored
  amounts in paise. Do not recalculate the order with today's catalogue prices.
- The legacy names `showOilGst`, `oilGstLabel` and `oilGst` are retained for native
  template compatibility. Version 3 displays **GST (5%, included)** for all
  products. Earlier snapshots retain **Oil GST (5%, included)** for version 2
  and **Oil GST (5%)** for version 1.
  The HTML displays supplied values; it never adds the displayed included tax.
- `customer.apartment` can be an empty string. `customer.phone` is the normalized
  ten-digit Indian number; the template adds `+91`.
- `isSample` is `true` only for an explicitly authorized synthetic sample send.
  It changes the preheader, introductory copy, total label and footer, and adds
  a prominent sample disclaimer. Omit it or use `false` for a real verified order.
- For legacy orders without a pricing snapshot, omit the tax row and derive the
  breakdown only when validated saved line totals exactly equal the final total.
  An unexplained remainder needs review. Never guess a ₹49 delivery fee or tax
  for an older order.

Use this template only after payment is independently verified server-side and
the order is saved as paid. Browser checkout review, payment-dialog creation and
unpaid custom enquiries do not count as paid orders. A custom request needs
separate copy acknowledging an unpaid quote request.

## What to provide for connection

The sender's email address, sender name, Brevo template ID, and a nominated test
recipient are configuration details that the owner can share.

**Do not paste API keys, account passwords, or session cookies into chat or Git.**
Store the Brevo API key securely as a runtime secret. This app deploys to
Cloudflare, so the future integration should read `BREVO_API_KEY` from Worker
secrets, never `NEXT_PUBLIC_*` or browser code. It will also need sender/template
configuration; writing a key alone does not establish delivery readiness.

The customer queue stops retries 25 minutes after its persisted first attempt,
within Brevo's documented 30-minute idempotency window. It freezes the sender,
recipient, template, saved parameters and UUID before transmitting. A two-minute
lease fences concurrent processors and completion; six attempts is the maximum.
An uncertain expired attempt becomes `needs_review` and is never automatically
resent. No historical paid-order backfill is performed. Email-provider acceptance
is not proof of inbox delivery.

Owner alerts remain a separate Resend channel. They require `RESEND_API_KEY`,
`SELLER_ORDER_EMAIL` and `SELLER_ORDER_FROM_EMAIL`; Brevo credentials do not
configure this channel. Missing owner configuration does not suppress the
customer queue. The Cloudflare scheduler runs both configured channels every
five minutes using `NOTIFICATION_CRON_SECRET` and the existing D1 binding.

## Release checks

1. Pass the current unit, D1, typecheck and Cloudflare build checks in an execution
   environment that meets the security audit's containment requirements.
2. Review and back up the D1 schema, then apply migrations through `0004` before
   deploying the new runtime. Confirm both notification kinds have a unique
   `(order_id, kind)` constraint. The additive migration does not send or backfill
   historical orders.
3. Keep the native Brevo template aligned with the checked-in HTML/text, including
   the plain **Delivery** label, and preserve variable autoescaping.
4. Confirm the Worker has all five `BREVO_*` values and a sufficiently long cron
   secret. The read-only provider check on November 30, 2026 authenticated and
   found template #1 active with customer parameters, the items loop and the tax
   label. It did not send mail or verify an inbox.
5. In an isolated staging environment with a nominated recipient, exercise a
   saved, independently verified paid-order fixture. Confirm exactly one customer
   job, stable retries, provider acceptance and the provider's delivered/bounced
   event. Confirm unpaid, duplicate and custom requests send nothing.
6. Deploy only after those checks, then review the admin **Customer
   acknowledgement** status. Investigate `needs_review` in Brevo before any resend.

## Verification boundary

Repository tests passed for required fields, optional conditions, loops, escaping,
saved GST, frozen payloads, retry deadlines, leases, paid-transition isolation,
duplicate handling and the additive D1 upgrade. The complete run reported 256
passing tests, no failures and two optional PostgreSQL skips. A read-only Brevo
check on November 30 confirmed template #1 active, the configured sender matching,
required variables present and the plain Delivery label aligned. No new email
was sent. The historical sample was accepted and reported delivered on November
23; it does not validate the new automatic queue. Actual saved-order-to-provider
delivery and Gmail/Outlook appearance remain unverified. Provider acceptance is
distinct from delivery to the destination server or inbox placement.

References:
- [Transactional email API](https://developers.brevo.com/reference/send-transac-email)
- [Template variables](https://help.brevo.com/hc/en-us/articles/4402386448530--Manual-Personalize-your-messages-with-dynamic-content-Brevo-Template-Language)
- [Variable escaping](https://help.brevo.com/hc/en-us/articles/4405381108626-Modify-the-output-of-a-variable-using-filters)
- [Senders and domains](https://developers.brevo.com/docs/getting-started-with-senders-and-domains)
