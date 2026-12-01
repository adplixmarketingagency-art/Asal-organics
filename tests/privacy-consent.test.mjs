import assert from "node:assert/strict";
import test from "node:test";
import { CONSENT_MAX_AGE_MS, parseCookieConsent, PRIVACY_POLICY_VERSION, readOrderConsent } from "../src/lib/privacy-consent.ts";
import { prepareCheckoutReview } from "../src/lib/checkout.ts";
import { prepareCustomMasalaRequest } from "../src/lib/custom-masala-request.ts";
import { POST } from "../src/app/api/checkout/route.ts";
import { orderConsent } from "./helpers/privacy.mjs";

const now = Date.parse("2026-12-01T12:00:00Z");
const cookie = { version: 1, policyVersion: PRIVACY_POLICY_VERSION, marketing: false, updatedAt: new Date(now).toISOString() };
const customer = { fullName: "Synthetic Customer", email: "synthetic@example.com", phone: "9876543210",
  address: "12 Test Street", apartment: "", city: "Chennai", state: "Tamil Nadu", pincode: "600001", country: "IN" };
const checkout = { customer, items: [{ productId: "sesame", quantity: 1 }] };
const custom = { customer, requestId: "7dcfc4de-8927-4e6e-9f01-042f6e93fbcd", quantities: { coriander: "100" }, otherIngredients: "" };

test("cookie choices fail closed for missing, malformed, old-version, expired and future records", () => {
  for (const raw of [null, "", "{", "null", "[]", "true", JSON.stringify({}),
    JSON.stringify({ ...cookie, version: 2 }), JSON.stringify({ ...cookie, policyVersion: "old" }),
    JSON.stringify({ ...cookie, marketing: "true" }), JSON.stringify({ ...cookie, updatedAt: "invalid" }),
    JSON.stringify({ ...cookie, updatedAt: new Date(now + 1).toISOString() }),
    JSON.stringify({ ...cookie, updatedAt: new Date(now - CONSENT_MAX_AGE_MS).toISOString() }),
  ]) assert.equal(parseCookieConsent(raw, now), null, String(raw));
  assert.deepEqual(parseCookieConsent(JSON.stringify(cookie), now), cookie);
  assert.equal(parseCookieConsent(JSON.stringify({ ...cookie, marketing: true }), now).marketing, true);
});

test("order consent requires explicit acknowledgement and does not require marketing", () => {
  for (const value of [null, {}, true, [], { ...orderConsent, privacyAccepted: false },
    { ...orderConsent, privacyAccepted: "true" }, { ...orderConsent, policyVersion: "old" },
    { ...orderConsent, marketing: "true" }, { ...orderConsent, marketing: undefined },
  ]) assert.equal(readOrderConsent(value), null);
  const result = readOrderConsent({ ...orderConsent, recordedAt: "forged", unrelated: "discard" }, new Date(now));
  assert.deepEqual(result, { ...orderConsent, recordedAt: new Date(now).toISOString() });
});

test("both order preparation paths reject missing or forged acknowledgements and accept marketing rejection", () => {
  for (const [prepare, body] of [[prepareCheckoutReview, checkout], [prepareCustomMasalaRequest, custom]]) {
    for (const consent of [undefined, null, {}, { ...orderConsent, privacyAccepted: false },
      { ...orderConsent, policyVersion: "old" }, { ...orderConsent, marketing: "yes" }]) {
      const result = prepare({ ...body, consent });
      assert.equal(result.ok, false);
      assert.match(result.error, /privacy policy/);
    }
    for (const marketing of [false, true]) {
      const result = prepare({ ...body, consent: { ...orderConsent, marketing } });
      assert.equal(result.ok, true);
      const saved = (result.review ?? result.request).customer.privacyConsent;
      assert.equal(saved.privacyAccepted, true);
      assert.equal(saved.policyVersion, PRIVACY_POLICY_VERSION);
      assert.equal(saved.marketing, marketing);
      assert.ok(Number.isFinite(Date.parse(saved.recordedAt)));
    }
  }
});

test("checkout API rejects an acknowledgement bypass and returns the normalized consent when accepted", async () => {
  for (const [consent, status] of [[undefined, 422], [{ ...orderConsent, privacyAccepted: false }, 422], [orderConsent, 200]]) {
    const response = await POST(new Request("http://localhost/api/checkout", { method: "POST",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...checkout, consent }) }));
    assert.equal(response.status, status);
    const body = await response.json();
    if (status === 200) assert.equal(body.customer.privacyConsent.marketing, false);
  }
});
