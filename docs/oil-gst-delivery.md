# Product GST and delivery pricing — 30 November 2026

## Current checkout behavior

The store owner requested that **all catalogue products use 5% GST included in
their listed prices**. This is the configured storefront pricing instruction;
it is **not independent verification** of the GST classification/rate for every
product or of the seller's registration and invoice obligations. Confirm those
items with a qualified Indian tax professional before collecting GST in a live
store.

Checkout does not increase product prices or add GST a second time. For each
cart line it extracts the included portion as `round(grossPaise × 5 / 105)`.
The displayed `Product Price (before GST)` is the gross product subtotal minus
the extracted GST. The `GST 5% (included)` line is the extracted amount. The
two lines reconcile exactly to the existing gross catalogue subtotal, including
paise rounding. The server-calculated total remains:

```text
gross catalogue product prices + ₹49 delivery per nonempty order
```

Example: a ₹420 listed product is displayed as ₹400 product price + ₹20 GST
(included), then ₹49 delivery, for the unchanged **₹469 total**. The ₹49 delivery
charge is shown separately and is not included in the product GST calculation.

New immutable order pricing snapshots use version 3 and persist both the gross
product subtotal and the extracted product/GST values. Existing version 1 and 2
snapshots are not reinterpreted or rewritten; the admin view continues to render
their historical oil-only breakdown. Pricing JSON is stored in the existing
nullable order column; no schema migration is required for the new fields.

## Live-payment dependency

The live payment handler now requires the version-3 all-products-included-GST
pricing status rather than rejecting non-oil products as unconfigured. This
does not override any other launch gate: live payment configuration, durable
order storage, food-label review, catalogue/total approvals, provider secrets,
webhook configuration and business approvals must still be completed and
verified. See [payment setup](payments.md).

## Historical change record

On 17 November 2026, the pricing code covered six edible-oil products only and
left other catalogue tax treatment pending. That earlier implementation and
its test records are retained in Git history; they do not describe the current
owner-requested all-product configuration. The old oil-rate references were
specific to those oil product classifications and must not be generalized as
legal support for every product at 5%.

## Validation status

Source-level expectations have been updated for version-3 snapshots, mixed and
non-oil carts, the included GST breakdown and unchanged payable totals. Tests,
type checking, production build and browser validation have **not yet been run**
for this change. No payment has been submitted and no deployment or live-mode
activation has occurred.
