import { orderConsent } from "./helpers/privacy.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { createHash } from "node:crypto";
import { createPendingOrder, attachRazorpayOrder, markPaid, getOrder, recordWebhook } from "../src/lib/orders.ts";
import { getAdminOrder, listAdminOrders, updateFulfillment } from "../src/lib/admin-orders.ts";
import { processNotifications, retryNotification } from "../src/lib/order-notifications.ts";
import { processAcknowledgements } from "../src/lib/customer-notifications.ts";
import { prepareCheckoutReview } from "../src/lib/checkout.ts";
import { allowLogin, createOwnerSession, revokeOwnerSession, sessionOwner, ownerCookie } from "../src/lib/owner-session.ts";

test("D1 acknowledgement upgrade preserves historical jobs and never backfills paid orders", async () => {
  const mf = new Miniflare(convertV4MiniflareOptions({ name: "ack-upgrade-test", modules: true,
    script: "export default {fetch(){return new Response('test')}}", compatibilityDate: "2026-11-02", d1Databases: ["ASAL_DB"] }));
  try {
    const db = await mf.getD1Database("ASAL_DB");
    const migrate = (name) => db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8")
      .replace(/--[^\n]*/g, "").replace(/\n/g, " "));
    for (const name of ["0001_orders_and_owner.sql", "0002_order_pricing.sql", "0003_custom_masala_requests.sql"]) await migrate(name);
    const insert = (id) => db.prepare(`INSERT INTO asal_orders(id,receipt,status,amount_paise,currency,customer,items)
      VALUES(?,?,'pending',10500,'INR','{}','[]')`).bind(id, id).run();
    const oldId = "00000000-0000-4000-8000-000000000010";
    const newId = "00000000-0000-4000-8000-000000000011";
    await insert(oldId);
    await db.prepare("UPDATE asal_orders SET status='paid' WHERE id=?").bind(oldId).run();
    await db.prepare(`UPDATE asal_notification_outbox SET status='sent',attempts=2,delivery='{"frozen":"historical"}',
      first_attempt_at='2026-11-01T00:00:00Z',sent_at='2026-11-01T00:01:00Z' WHERE order_id=?`).bind(oldId).run();
    const before = await db.prepare("SELECT * FROM asal_notification_outbox WHERE order_id=?").bind(oldId).first();
    await migrate("0004_customer_acknowledgements.sql");
    const after = await db.prepare("SELECT * FROM asal_notification_outbox WHERE order_id=?").bind(oldId).first();
    assert.deepEqual(after, { ...before, provider_message_id: null });
    await db.prepare("UPDATE asal_orders SET status='paid' WHERE id=?").bind(oldId).run();
    assert.equal((await db.prepare("SELECT count(*) AS n FROM asal_notification_outbox WHERE order_id=?").bind(oldId).first()).n, 1);
    await insert(newId);
    await db.prepare("UPDATE asal_orders SET status='paid' WHERE id=?").bind(newId).run();
    await db.prepare("UPDATE asal_orders SET status='paid' WHERE id=?").bind(newId).run();
    const jobs = (await db.prepare("SELECT id,kind FROM asal_notification_outbox WHERE order_id=? ORDER BY kind").bind(newId).all()).results;
    assert.deepEqual(jobs.map(({ kind }) => kind), ["customer_order_paid", "seller_order_paid"]);
    assert.notEqual(jobs[0].id, jobs[1].id);
    assert.match(jobs[0].id, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  } finally { await mf.dispose(); }
});

test("D1: real SQLite order transactions, notification leases, sessions and distributed rate limits", async () => {
  const mf = new Miniflare(convertV4MiniflareOptions({ name: "test", modules: true, script: "export default {fetch(){return new Response('test')}}",
    compatibilityDate: "2026-11-02", d1Databases: ["ASAL_DB"] }));
  const db = await mf.getD1Database("ASAL_DB");
  const oldFetch = globalThis.fetch;
  const oldStorage = process.env.ORDER_STORAGE;
  const oldContext = globalThis[Symbol.for("__cloudflare-context__")];
  const envKeys = ["RESEND_API_KEY", "SELLER_ORDER_EMAIL", "SELLER_ORDER_FROM_EMAIL", "BREVO_API_KEY",
    "BREVO_FROM_EMAIL", "BREVO_FROM_NAME", "BREVO_REPLY_TO_EMAIL", "BREVO_ORDER_TEMPLATE_ID"];
  const oldEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  try {
    await db.exec(readFileSync(new URL("../migrations/0001_orders_and_owner.sql", import.meta.url), "utf8")
      .replace(/--[^\n]*/g, "").replace(/\n/g, " "));
    await db.exec(readFileSync(new URL("../migrations/0002_order_pricing.sql", import.meta.url), "utf8")
      .replace(/--[^\n]*/g, "").replace(/\n/g, " "));
    await db.exec(readFileSync(new URL("../migrations/0003_custom_masala_requests.sql", import.meta.url), "utf8")
      .replace(/--[^\n]*/g, "").replace(/\n/g, " "));
    await db.exec(readFileSync(new URL("../migrations/0004_customer_acknowledgements.sql", import.meta.url), "utf8")
      .replace(/--[^\n]*/g, "").replace(/\n/g, " "));
    globalThis[Symbol.for("__cloudflare-context__")] = { env: { ASAL_DB: db } };
    process.env.ORDER_STORAGE = "d1";
    const customer = { fullName: "Synthetic D1 Test", phone: "9876543210", email: "synthetic@example.com", address: "12 Test Street", apartment: "",
      city: "Chennai", state: "Tamil Nadu", pincode: "600001", country: "IN" };
    const review = prepareCheckoutReview({ consent: orderConsent, customer, items: [{ productId: "sesame", quantity: 2 }] }).review;
    const order = await createPendingOrder(review, "synthetic-d1-order");
    assert.equal(order.amountPaise, 116900);
    assert.deepEqual((await getOrder(order.id)).customer.privacyConsent, review.customer.privacyConsent);
    assert.deepEqual((await getOrder(order.id)).pricing, review.pricing);
    assert.deepEqual((await getAdminOrder(order.id)).pricing, review.pricing);
    // Rows created before this feature must not receive a guessed breakdown.
    await db.prepare(`INSERT INTO asal_orders(id,receipt,status,amount_paise,currency,customer,items)
      VALUES('00000000-0000-4000-8000-000000000001','legacy-order','pending',42000,'INR',?,?)`)
      .bind(JSON.stringify(customer), "[]").run();
    assert.equal((await getAdminOrder("00000000-0000-4000-8000-000000000001")).pricing, null);
    const previousPricing = { ...review.pricing, version: 1, oilGstPaise: 5600, totalPaise: 122500, taxStatus: "oil_rates_verified" };
    delete previousPricing.priceIncludesGst;
    delete previousPricing.productAmountPaise;
    delete previousPricing.gstPercent;
    delete previousPricing.gstPaise;
    await db.prepare("UPDATE asal_orders SET amount_paise=122500,pricing=? WHERE id='00000000-0000-4000-8000-000000000001'")
      .bind(JSON.stringify(previousPricing)).run();
    const previousOrder = await getAdminOrder("00000000-0000-4000-8000-000000000001");
    assert.equal(previousOrder.amountPaise, 122500, "GST-inclusive correction must not rewrite older payment amounts");
    assert.deepEqual(previousOrder.pricing, previousPricing);
    const versionTwoPricing = { ...previousPricing, version: 2, priceIncludesGst: true,
      oilGstPaise: 5333, totalPaise: 116900 };
    await db.prepare("UPDATE asal_orders SET amount_paise=116900,pricing=? WHERE id='00000000-0000-4000-8000-000000000001'")
      .bind(JSON.stringify(versionTwoPricing)).run();
    const versionTwoOrder = await getAdminOrder("00000000-0000-4000-8000-000000000001");
    assert.equal(versionTwoOrder.amountPaise, 116900);
    assert.deepEqual(versionTwoOrder.pricing, versionTwoPricing, "version 2 keeps its original oil-only included-GST snapshot");
    assert.equal(await attachRazorpayOrder(order.id, "order_synthetic"), true);
    assert.ok(Array.isArray((await getOrder(order.id)).items));
    await assert.rejects(updateFulfillment(order.id, "unfulfilled", "packed", "owner@example.com"), { status: 409 });
    assert.deepEqual(await Promise.all([markPaid(order.id, "pay_synthetic"), markPaid(order.id, "pay_synthetic")]), [true, true]);
    assert.equal(await markPaid(order.id, "pay_wrong"), false);
    assert.equal((await db.prepare("SELECT count(*) AS n FROM asal_notification_outbox").first()).n, 2);
    assert.equal((await getAdminOrder(order.id)).customerNotification.status, "pending");
    const changes = await Promise.allSettled([updateFulfillment(order.id, "unfulfilled", "packed", "owner@example.com"),
      updateFulfillment(order.id, "unfulfilled", "packed", "other@example.com")]);
    assert.equal(changes.filter(x => x.status === "fulfilled").length, 1);
    assert.equal((await getAdminOrder(order.id)).history.length, 1);
    assert.equal((await listAdminOrders({ filter: "packed", page: 1, search: "synthetic" })).total, 1);
    assert.equal((await listAdminOrders({ filter: "all", page: 1, search: "' OR 1=1" })).total, 0);
    assert.equal(await recordWebhook("event_synthetic", order.id, "payment.captured", {}), true);
    assert.equal(await recordWebhook("event_synthetic", order.id, "payment.captured", {}), false);
    Object.assign(process.env, { RESEND_API_KEY: "test-only", SELLER_ORDER_EMAIL: "owner@example.com", SELLER_ORDER_FROM_EMAIL: "orders@example.com" });
    const sent = [];
    globalThis.fetch = async (_url, init) => { sent.push(init); return Response.json({ id: "no-real-email" }); };
    await Promise.all([processNotifications(), processNotifications()]);
    assert.equal(sent.length, 1);
    assert.match(JSON.parse(sent[0].body).html, /New paid order/);
    assert.match(JSON.parse(sent[0].body).html, /₹1,169/);
    const frozenSeller = await db.prepare("SELECT delivery FROM asal_notification_outbox WHERE kind='seller_order_paid'").first();
    assert.equal(JSON.parse(frozenSeller.delivery).html, JSON.parse(sent[0].body).html);
    assert.equal((await getAdminOrder(order.id)).notification.status, "sent");
    await db.prepare("UPDATE asal_notification_outbox SET status='retry' WHERE kind='seller_order_paid'").run();
    process.env.SELLER_ORDER_EMAIL = "changed@example.com";
    globalThis.fetch = async (_url, init) => { sent.push(init); return Response.json({}, { status: 500 }); };
    await db.prepare("UPDATE asal_notification_outbox SET next_attempt_at='2020-01-01T00:00:00Z' WHERE kind='seller_order_paid'").run();
    await processNotifications();
    assert.equal(sent[0].body, sent[1].body);
    await retryNotification(order.id);
    await db.prepare("UPDATE asal_notification_outbox SET first_attempt_at='2020-01-01T00:00:00Z' WHERE kind='seller_order_paid'").run();
    assert.equal((await processNotifications()).processed, 0);
    assert.equal((await getAdminOrder(order.id)).notification.status, "needs_review");
    await assert.rejects(retryNotification(order.id), { status: 409 });

    Object.assign(process.env, { BREVO_API_KEY: "synthetic-only", BREVO_FROM_EMAIL: "orders@example.com",
      BREVO_FROM_NAME: "Synthetic Shop", BREVO_REPLY_TO_EMAIL: "support@example.com", BREVO_ORDER_TEMPLATE_ID: "1" });
    const customerSends = [];
    globalThis.fetch = async (url, init) => {
      assert.equal(url, "https://api.brevo.com/v3/smtp/email");
      customerSends.push(init);
      return Response.json({ messageId: "<synthetic@example.com>" });
    };
    await Promise.all([processAcknowledgements(), processAcknowledgements()]);
    assert.equal(customerSends.length, 1, "concurrent customer processors claim a job once");
    const acknowledgement = (await getAdminOrder(order.id)).customerNotification;
    assert.equal(acknowledgement.status, "sent");
    assert.equal(acknowledgement.providerMessageId, "<synthetic@example.com>");
    assert.notEqual(acknowledgement.id, (await getAdminOrder(order.id)).notification.id);
    assert.deepEqual(JSON.parse(customerSends[0].body).to.map(x => x.email), [customer.email]);
    assert.equal(JSON.parse(customerSends[0].body).params.orderTotal, "₹1,169");
    assert.equal(await markPaid(order.id, "pay_synthetic"), true);
    assert.equal((await db.prepare("SELECT count(*) AS n FROM asal_notification_outbox").first()).n, 2);
    await db.prepare("UPDATE asal_notification_outbox SET status='retry',next_attempt_at='2020-01-01T00:00:00Z' WHERE kind='customer_order_paid'").run();
    process.env.BREVO_FROM_EMAIL = "changed@example.com";
    process.env.BREVO_ORDER_TEMPLATE_ID = "2";
    globalThis.fetch = async (_url, init) => { customerSends.push(init); return Response.json({}, { status: 500 }); };
    await processAcknowledgements();
    assert.equal(customerSends[0].body, customerSends[1].body, "customer retries retain the frozen payload and UUID");
    await db.prepare("UPDATE asal_notification_outbox SET first_attempt_at='2020-01-01T00:00:00Z',next_attempt_at='2020-01-01T00:00:00Z' WHERE kind='customer_order_paid'").run();
    globalThis.fetch = async () => assert.fail("expired customer request must not reach provider");
    assert.equal((await processAcknowledgements()).processed, 0);
    assert.equal((await getAdminOrder(order.id)).customerNotification.status, "needs_review");

    const config = { email: "owner@example.com", version: "test-version", passwordHash: "test-only" };
    const token = await createOwnerSession(config, db);
    const headers = new Headers({ cookie: ownerCookie(token) });
    assert.deepEqual(await sessionOwner(headers, config, db), { email: config.email });
    assert.equal(await sessionOwner(headers, { ...config, version: "rotated" }, db), null);
    assert.equal(await sessionOwner(new Headers({ cookie: ownerCookie("b".repeat(64)) }), config, db), null);
    assert.equal((await db.prepare("SELECT token_hash FROM asal_owner_sessions").first()).token_hash, createHash("sha256").update(token).digest("hex"));
    await revokeOwnerSession(headers, db);
    assert.equal(await sessionOwner(headers, config, db), null);
    const expired = await createOwnerSession(config, db);
    await db.prepare("UPDATE asal_owner_sessions SET expires_at=1").run();
    assert.equal(await sessionOwner(new Headers({ cookie: ownerCookie(expired) }), config, db), null);
    const decisions = await Promise.all(Array.from({ length: 12 }, () => allowLogin("192.0.2.1", db, 900)));
    assert.equal(decisions.filter(Boolean).length, 10);
    const blocked = await Promise.all(Array.from({ length: 60 }, () => allowLogin("192.0.2.1", db, 900)));
    assert.ok(blocked.every((allowed) => !allowed));
    assert.equal((await db.prepare("SELECT attempts FROM asal_login_limits WHERE key='global:1'").first()).attempts, 10,
      "IP-rejected requests must not consume the shared budget");
    assert.equal(await allowLogin("192.0.2.2", db, 900), true, "another IP can still sign in");
    const distributed = await Promise.all(Array.from({ length: 60 }, (_, index) => allowLogin(`198.51.100.${index + 1}`, db, 900)));
    assert.equal(distributed.filter(Boolean).length, 49, "the shared limit still admits at most 60 attempts per bucket");
    assert.equal(await allowLogin("203.0.113.1", db, 900), false);
    assert.equal(await allowLogin("192.0.2.1", db, 1800), true);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldStorage === undefined) delete process.env.ORDER_STORAGE; else process.env.ORDER_STORAGE = oldStorage;
    for (const key of envKeys) if (oldEnv[key] === undefined) delete process.env[key]; else process.env[key] = oldEnv[key];
    globalThis[Symbol.for("__cloudflare-context__")] = oldContext;
    await mf.dispose();
  }
});
