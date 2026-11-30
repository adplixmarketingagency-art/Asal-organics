# Brevo order-received email

## Approved intent

The customer receives an order acknowledgement with the exact Asal link-preview
banner (`public/images/asal-social.png`) above their order details. The owner
selected Brevo and asked for the template to be created before supplying account
credentials.

## Approach

Create an importable HTML transactional template using Brevo's documented
`params`, `for`, and `if` template language. Reuse the existing banner, forest
green, warm gold, and cream. Include a plain-text equivalent and a clearly
synthetic parameter example so the owner can preview it in Brevo.

Compared with a screenshot-only design, an HTML template keeps order details
readable and accessible when images are blocked. Compared with an inline sending
integration, a native Brevo template can be created and reviewed without API keys.

## Requirements

- Use `https://asaliyarkaiangadi.in/images/asal-social.png` without cropping,
  repainting, or replacing its wording.
- Use a responsive, maximum 600px email layout and inline essential styles.
- Show the order receipt/date, customer name, all items, quantities, pack sizes,
  line amounts, stored subtotal/tax/delivery/total, and delivery/contact details.
- Keep customer-provided text escaped; do not use `safe` or disable autoescaping.
- Show apartment/landmark and the oil-tax breakdown only when applicable.
- Include a plain-text alternative without relying on the banner.
- Treat all amounts as preformatted strings from the stored server-side order
  and pricing snapshot, not values supplied by the browser or computed in HTML.
- The paid-order template is only for a server-verified, saved paid order.
  Do not imply dispatch, delivery timing, or a tax invoice.
- Preserve existing seller Resend alerts, checkout, payment locks, and orders.

## Deferred activation

No provider provisioning, external sends, API client, queue/schema migration,
SMS, or deployment in this template task. Account connection and automatic sends
require a verified Brevo sender, an authenticated sending domain, server-only API
credentials, and a separately tested payment-event/notification integration.
An unpaid custom request needs a different acknowledgement, not this template.

## Acceptance

Static template checks pass; synthetic desktop and mobile previews show the
complete banner and readable details; the text-only version retains essential
details. Actual Brevo rendering and inbox delivery are checked after connection.
