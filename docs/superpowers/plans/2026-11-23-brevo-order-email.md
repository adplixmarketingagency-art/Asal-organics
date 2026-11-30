# Brevo Order Email Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this small artifact task inline. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the approved Asal-branded customer order email ready to import into Brevo.

**Architecture:** Native Brevo HTML/text templates consume stored-order parameters. No sending code or provider account changes before credentials and sender verification.

**Tech Stack:** HTML email tables, inline CSS, Brevo Template Language, Node's test runner.

**Spec:** `/Users/suganthanpraba/Documents/Asal/docs/superpowers/specs/2026-11-23-brevo-order-email-design.md`

## Global Constraints

- Exact uncropped existing banner; maximum 600px responsive layout.
- Default Brevo escaping stays enabled; no scripts, forms, tracking or secret values.
- All monetary values come from the stored order; this is for verified paid orders only.
- Keep existing payment, admin, notification and deployment code untouched.

## Review Focus

- Multiple items must repeat without truncating the order.
- An empty apartment must not create a literal placeholder.
- No oil tax must omit the optional tax row.
- Image-blocking must not hide essential order details.
- HTML-like customer text must remain text, not executable markup.

### Task 1: Importable template and owner handoff

**Files:**
- Create: `docs/emails/asal-order-received.html`
- Create: `docs/emails/asal-order-received.txt`
- Create: `docs/emails/asal-order-received.example.json`
- Create: `docs/emails/README.md`
- Test: `tests/customer-email-template.test.mjs`

**Interfaces:**
- Consumes: `params.customer`, `params.items`, receipt/date and formatted stored-price strings, documented in the example.
- Produces: Brevo-native HTML/plain-text templates; no runtime sending API.

- [x] Add checks for the exact banner, repeated item parameters, optional fields,
  default escaping, accessible table headings, plain-text detail coverage, and
  internally consistent synthetic example amounts.
- [x] Run the new test and verify it fails because the template is missing.
- [x] Create the HTML/text templates, synthetic example and secure setup instructions.
- [x] Run the new test, full suite and desktop/mobile preview checks.
- [x] Update the project graph and report precisely what is ready and not activated.

## Execution record

Owner explicitly requested creation now and credentials later. This task therefore
delivers the template artifact now; real sending integration is deferred rather
than presented as an active or provisioned service.

Verification: the three new artifact tests failed on missing template files,
then passed after creation. Full `npm test`: 181 passed, 0 failed, 2 skipped
(optional PostgreSQL integration checks). Desktop 900px and mobile 390px previews
had no horizontal overflow and retained the original 1200:630 banner ratio.
Synthetic optional-field and HTML-like-text previews passed; no Brevo-native
render or inbox-delivery claim is made. The production banner URL returned 200.
`graphify update .` completed; this update covers code only, not semantic HTML.
No API keys, account changes, external sends, commits or deployment were made.

Final independent review found no important or critical artifact issues.
The README's generic "preview/test request" wording was clarified so the owner
does not try passing parameters to Brevo's separate non-parameterized `sendTest`
operation. Brevo-native rendering and delivery remain deferred until connection.
