import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createRazorpayWebhookHandler } from "../src/lib/webhook-handlers.ts";

const secret = "synthetic-webhook-secret";
const config = { enabled: true, mode: "live", keyId: "rzp_live_dummy", keySecret: "dummy",
  webhookSecret: secret, databaseUrl: "", catalogueApproved: true, purchaseTotalApproved: true };
const order = { id: "merchant-dummy", razorpayOrderId: "order_dummy", amountPaise: 137900, currency: "INR" };
const captured = { id: "pay_dummy", order_id: "order_dummy", amount: 137900, currency: "INR", status: "captured" };
const event = { event: "payment.captured", payload: { payment: { entity: { id: "pay_dummy", order_id: "order_dummy" } } } };
function request(raw = JSON.stringify(event), signature, eventId = "event_dummy") {
  const headers = { "x-razorpay-signature": signature ?? createHmac("sha256", secret).update(raw).digest("hex") };
  if (eventId) headers["x-razorpay-event-id"] = eventId;
  return new Request("https://store.example/api/webhooks/razorpay", { method: "POST", headers, body: raw });
}
function fixture(overrides = {}) {
  const calls = [];
  const handler = createRazorpayWebhookHandler({
    paymentConfig: () => config,
    getOrderByRazorpayId: async (id) => { calls.push(["lookup", id]); return order; },
    fetchRazorpayPayment: async (_config, id) => { calls.push(["fetch", id]); return captured; },
    markPaid: async (id, paymentId) => { calls.push(["paid", id, paymentId]); return true; },
    recordWebhook: async (id) => { calls.push(["record", id]); return true; },
    ...overrides,
  });
  return { handler, calls };
}

test("enabled live webhooks accept D1-backed config without a PostgreSQL URL", async () => {
  const api = fixture();
  const response = await api.handler(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { received: true });
  assert.deepEqual(api.calls, [["lookup", "order_dummy"], ["fetch", "pay_dummy"], ["paid", "merchant-dummy", "pay_dummy"], ["record", "event_dummy"]]);
});

test("disabled, sandbox and unsigned configurations never access orders or the provider", async () => {
  for (const change of [{ enabled: false }, { mode: "test" }, { webhookSecret: "" }]) {
    const api = fixture({ paymentConfig: () => ({ ...config, ...change }) });
    assert.equal((await api.handler(request())).status, 404);
    assert.deepEqual(api.calls, []);
  }
  const api = fixture();
  assert.equal((await api.handler(request(JSON.stringify(event), "0".repeat(64)))).status, 400);
  assert.equal((await api.handler(request(JSON.stringify(event), undefined, ""))).status, 400);
  assert.equal((await api.handler(request("x".repeat(256 * 1024 + 1)))).status, 413);
  assert.deepEqual(api.calls, []);
});

test("provider amount, identity, capture status, currency and order must match before confirming", async () => {
  for (const change of [{ amount: 1 }, { id: "pay_other" }, { order_id: "order_other" }, { currency: "USD" }, { status: "authorized" }]) {
    const api = fixture({ fetchRazorpayPayment: async () => ({ ...captured, ...change }) });
    assert.equal((await api.handler(request())).status, 400);
    assert.deepEqual(api.calls, [["lookup", "order_dummy"]]);
  }
});

test("processing failures stay retryable and are not recorded as successful events", async () => {
  const api = fixture({ markPaid: async () => false });
  assert.equal((await api.handler(request())).status, 409);
  assert.deepEqual(api.calls, [["lookup", "order_dummy"], ["fetch", "pay_dummy"]]);
  const unavailable = fixture({ fetchRazorpayPayment: async () => { throw new Error("synthetic provider outage"); } });
  assert.equal((await unavailable.handler(request())).status, 500);
  assert.deepEqual(unavailable.calls, [["lookup", "order_dummy"]]);
});
