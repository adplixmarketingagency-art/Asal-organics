import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { checkPaymentOrderRequest } from "../src/lib/payment-request-limits.ts";
import { createPaymentHandlers } from "../src/lib/payment-handlers.ts";
import { orderConsent } from "./helpers/privacy.mjs";

const contextSymbol = Symbol.for("__cloudflare-context__");
const ipRequest = (ip = "192.0.2.1", extra = {}) => new Request("https://asaliyarkaiangadi.in/api/create-order", {
  headers: { "cf-connecting-ip": ip, ...extra },
});

async function withD1(work) {
  const mf = new Miniflare(convertV4MiniflareOptions({
    name: "payment-limits-test", modules: true, script: "export default {fetch(){return new Response('test')}}",
    compatibilityDate: "2026-11-02", d1Databases: ["ASAL_DB"],
  }));
  const previousContext = globalThis[contextSymbol];
  const previousEnv = Object.fromEntries(["ORDER_STORAGE", "NODE_ENV", "DATABASE_URL"].map((key) => [key, process.env[key]]));
  try {
    const db = await mf.getD1Database("ASAL_DB");
    for (const migration of ["0001_orders_and_owner.sql", "0002_order_pricing.sql", "0003_custom_masala_requests.sql"]) {
      await db.exec(readFileSync(new URL(`../migrations/${migration}`, import.meta.url), "utf8")
        .replace(/--[^\n]*/g, "").replace(/\n/g, " "));
    }
    globalThis[contextSymbol] = { env: { ASAL_DB: db }, cf: { colo: "MAA" } };
    process.env.ORDER_STORAGE = "d1";
    process.env.NODE_ENV = "production";
    delete process.env.DATABASE_URL;
    await work(db);
  } finally {
    if (previousContext === undefined) delete globalThis[contextSymbol]; else globalThis[contextSymbol] = previousContext;
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    await mf.dispose();
  }
}

test("D1 payment limits atomically admit ten requests per IP and reject IPs before counting globally", async () => {
  await withD1(async (db) => {
    const decisions = await Promise.all(Array.from({ length: 12 }, () => checkPaymentOrderRequest(ipRequest(), 901)));
    assert.equal(decisions.filter((response) => response === null).length, 10);
    for (const response of decisions.filter(Boolean)) {
      assert.equal(response.status, 429);
      assert.equal(response.headers.get("retry-after"), "899");
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), { error: "Too many payment requests. Please try again later." });
    }
    const blocked = await Promise.all(Array.from({ length: 30 }, () => checkPaymentOrderRequest(ipRequest(), 901)));
    assert.ok(blocked.every((response) => response?.status === 429));
    assert.equal((await db.prepare("SELECT attempts FROM asal_custom_request_limits WHERE key='payment:global:1'").first()).attempts, 10);
    assert.equal(await checkPaymentOrderRequest(ipRequest("192.0.2.2"), 901), null);
    const rows = (await db.prepare("SELECT key,expires_at FROM asal_custom_request_limits").all()).results;
    assert.ok(rows.every((row) => /^payment:(ip:[a-f0-9]{64}|global):1$/.test(row.key) && row.expires_at === 1800));
    const hash = createHash("sha256").update("192.0.2.1").digest("hex");
    assert.ok(rows.some((row) => row.key === `payment:ip:${hash}:1`));
    assert.doesNotMatch(JSON.stringify(rows), /192\.0\.2/);
  });
});

test("D1 payment global budget admits at most 100 concurrent requests from different IPs", async () => {
  await withD1(async () => {
    const decisions = await Promise.all(Array.from({ length: 115 }, (_, index) =>
      checkPaymentOrderRequest(ipRequest(`198.51.100.${index + 1}`), 1799)));
    assert.equal(decisions.filter((response) => response === null).length, 100);
    assert.ok(decisions.filter(Boolean).every((response) => response.status === 429 && response.headers.get("retry-after") === "1"));
    assert.equal(await checkPaymentOrderRequest(ipRequest("198.51.100.1"), 1800), null);
  });
});

test("payment buckets expire without deleting custom-request counters", async () => {
  await withD1(async (db) => {
    await db.prepare("INSERT INTO asal_custom_request_limits(key,attempts,expires_at) VALUES('custom:global:0',7,900)").run();
    assert.equal(await checkPaymentOrderRequest(ipRequest(), 1799), null);
    assert.equal(await checkPaymentOrderRequest(ipRequest(), 1800), null);
    const rows = (await db.prepare("SELECT key,attempts,expires_at FROM asal_custom_request_limits").all()).results;
    assert.ok(rows.some((row) => row.key === "custom:global:0" && row.attempts === 7));
    assert.ok(rows.filter((row) => row.key.startsWith("payment:")).every((row) => row.key.endsWith(":2") && row.expires_at === 2700));
  });
});

test("equivalent IPv6 addresses and forged XFF values cannot obtain fresh IP budgets", async () => {
  await withD1(async () => {
    for (let index = 0; index < 10; index++) {
      assert.equal(await checkPaymentOrderRequest(ipRequest("2001:db8::1", { "x-forwarded-for": `192.0.2.${index + 1}` }), 901), null);
    }
    assert.equal((await checkPaymentOrderRequest(ipRequest("2001:0db8:0:0:0:0:0:1", { "x-forwarded-for": "203.0.113.1" }), 901)).status, 429);
  });
});

test("production requires runtime Cloudflare metadata and a valid connecting IP before storage", async () => {
  await withD1(async (db) => {
    for (const context of [undefined, { env: { ASAL_DB: db } }, { env: { ASAL_DB: db }, cf: {} }]) {
      globalThis[contextSymbol] = context;
      const response = await checkPaymentOrderRequest(ipRequest("192.0.2.1", { "cf-ray": "forged-MAA", "x-forwarded-for": "203.0.113.1" }), 901);
      assert.equal(response.status, 503);
      assert.equal(response.headers.get("cache-control"), "no-store");
    }
    globalThis[contextSymbol] = { env: { ASAL_DB: db }, cf: { colo: "MAA" } };
    for (const ip of ["", "unknown", "192.0.2.1, 203.0.113.1", "not-an-ip"]) {
      assert.equal((await checkPaymentOrderRequest(ipRequest(ip, { "x-forwarded-for": "192.0.2.2" }), 901)).status, 503);
    }
    assert.equal((await db.prepare("SELECT count(*) AS count FROM asal_custom_request_limits").first()).count, 0);
  });
});

test("missing or failed durable storage fails closed with a generic response", async () => {
  await withD1(async (db) => {
    for (const env of [{}, { ASAL_DB: { withSession() { throw new Error("sensitive storage credentials 192.0.2.1"); } } }]) {
      globalThis[contextSymbol] = { env, cf: { colo: "MAA" } };
      const response = await checkPaymentOrderRequest(ipRequest(), 901);
      assert.equal(response.status, 503);
      assert.doesNotMatch(await response.text(), /credentials|192\.0\.2\.1|ASAL_DB|payment:ip:/);
    }
    // The PG fallback must also refuse requests when no database is configured.
    globalThis[contextSymbol] = { env: { ASAL_DB: db }, cf: { colo: "MAA" } };
    process.env.ORDER_STORAGE = "postgres";
    assert.equal((await checkPaymentOrderRequest(ipRequest(), 901)).status, 503);
    // Local development gets no implicit no-storage bypass either.
    process.env.NODE_ENV = "development";
    assert.equal((await checkPaymentOrderRequest(ipRequest(), 901)).status, 503);
  });
});

test("missing or malformed durable counter results cannot admit a request", async () => {
  await withD1(async () => {
    for (const value of [undefined, null, 0, "not-a-count", 1.5]) {
      let globalCalls = 0;
      const db = {
        prepare() { return { bind() { return this; }, async first() { globalCalls++; return { attempts: 1 }; } }; },
        async batch() { return [{ results: [] }, { results: [{ attempts: value }] }]; },
      };
      globalThis[contextSymbol] = { env: { ASAL_DB: { withSession: () => db } }, cf: { colo: "MAA" } };
      assert.equal((await checkPaymentOrderRequest(ipRequest(), 901)).status, 503);
      assert.equal(globalCalls, 0);
    }
    const db = {
      prepare() { return { bind() { return this; }, async first() { return null; } }; },
      async batch() { return [{ results: [] }, { results: [{ attempts: 1 }] }]; },
    };
    globalThis[contextSymbol] = { env: { ASAL_DB: { withSession: () => db } }, cf: { colo: "MAA" } };
    assert.equal((await checkPaymentOrderRequest(ipRequest(), 901)).status, 503);
  });
});

test("both create-order aliases use the shared handler and the same durable budget", async () => {
  for (const path of ["src/app/api/create-order/route.ts", "src/app/api/payments/create-order/route.ts"]) {
    const source = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
    assert.match(source, /import \{ createPaymentHandlers \} from ["'][^"']*lib\/payment-handlers["']/);
    assert.match(source, /export const POST = createPaymentHandlers\(\)\.createOrder/);
  }
  await withD1(async () => {
    let providerCalls = 0;
    const deps = {
      paymentConfig: () => ({ enabled: true, mode: "test", keyId: "rzp_test_dummy", keySecret: "dummy-test-only-secret" }),
      checkPaymentOrderRequest: (request) => checkPaymentOrderRequest(request, 901),
      createPendingOrder: async () => assert.fail("Sandbox must not create a merchant order"),
      attachRazorpayOrder: async () => assert.fail("Sandbox must not attach a merchant order"),
      createRazorpayOrder: async (_config, amount) => { providerCalls++; return { id: "order_test123", amount, currency: "INR" }; },
    };
    const handlers = [createPaymentHandlers(deps), createPaymentHandlers(deps)];
    for (let index = 0; index < 12; index++) {
      const path = index % 2 ? "/api/payments/create-order" : "/api/create-order";
      const response = await handlers[index % 2].createOrder(new Request(`https://asaliyarkaiangadi.in${path}`, {
        method: "POST", headers: { "Content-Type": "application/json", "cf-connecting-ip": "192.0.2.1" },
        body: JSON.stringify({ consent: orderConsent, customer: {
          fullName: "Test Customer", email: "checkout@example.com", phone: "9876543210", address: "12 Test Street", apartment: "",
          city: "Chennai", state: "Tamil Nadu", pincode: "600001", country: "IN",
        }, items: [{ productId: "groundnut", quantity: 1 }] }),
      }));
      assert.equal(response.status, index < 10 ? 200 : 429);
    }
    assert.equal(providerCalls, 10, "new handler instances and alternate paths must not reset the durable budget");
  });
});
