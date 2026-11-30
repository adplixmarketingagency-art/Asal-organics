import assert from "node:assert/strict";
import test from "node:test";
import { acknowledgementRetryAllowed, claimAcknowledgement, CUSTOMER_ACK_WINDOW_MS, processAcknowledgements } from "../src/lib/customer-notifications.ts";
import { buildCustomerAcknowledgement } from "../src/lib/customer-acknowledgement.ts";

const config = { key: "synthetic-only", from: "orders@example.com", fromName: "Synthetic Shop", templateId: 1 };
const job = (overrides = {}) => ({
  id: "00000000-0000-4000-8000-000000000001", leaseId: "00000000-0000-4000-8000-000000000002",
  attempts: 1, firstAttemptAt: new Date().toISOString(), delivery: {}, ...overrides,
});

function savedOrder() {
  return {
    id: "00000000-0000-4000-8000-000000000003", receipt: "synthetic-receipt", status: "paid", orderKind: "standard",
    currency: "INR", amountPaise: 10500, createdAt: "2026-11-30T10:00:00.000Z",
    customer: { fullName: "Synthetic Customer", email: "customer@example.com", phone: "9000000000",
      address: "123 Synthetic Street", apartment: "", city: "Chennai", state: "Tamil Nadu", pincode: "600001", country: "IN" },
    items: [{ name: "Synthetic item", quantity: 1, unitPricePaise: 10500 }], pricing: null,
  };
}

// In-memory D1 statement boundary: exercise the real claim function without a
// database, provider, or clock wait. SQL execution itself needs integration tests.
function d1ClaimFixture({ delivery = null, failure = null, saved = savedOrder(), freezeMiss = false } = {}) {
  const state = { id: job().id, orderId: savedOrder().id, attempts: 1, firstAttemptAt: new Date().toISOString(),
    delivery, status: "retry", leaseId: null, leaseUntil: null };
  const calls = [];
  const interruption = new Error(`synthetic ${failure} interruption`);
  let nextFailure = failure;
  let leaseExpired = false;
  function interrupt(at) {
    if (nextFailure === at) { nextFailure = null; throw interruption; }
  }
  const db = {
    prepare(sql) {
      return {
        sql, values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          calls.push({ sql, values: this.values });
          if (sql.startsWith("SELECT")) {
            interrupt("select");
            return saved;
          }
          assert.match(sql, /SET delivery=coalesce\(delivery,\?\)/);
          assert.match(sql, /WHERE id=\? AND lease_id=\? AND status='processing'/);
          assert.deepEqual(this.values.slice(1), [state.id, state.leaseId]);
          interrupt("freeze-before-commit");
          if (freezeMiss) return null;
          state.delivery ??= this.values[0];
          interrupt("freeze-after-commit");
          return { id: state.id };
        },
        async run() {
          calls.push({ sql, values: this.values });
          assert.match(sql, /SET status='needs_review'/);
          assert.match(sql, /WHERE id=\? AND lease_id=\? AND status='processing'/);
          assert.deepEqual(this.values, [state.id, state.leaseId]);
          state.status = "needs_review";
          state.leaseId = null;
          state.leaseUntil = null;
          return { success: true };
        },
      };
    },
    async batch(statements) {
      const claim = statements[2];
      assert.match(claim.sql, /first_attempt_at=coalesce\(first_attempt_at,/);
      assert.match(claim.sql, /n\.attempts<6/);
      assert.match(claim.sql, /n\.lease_until</);
      if (state.status === "needs_review" || state.status === "processing" && !leaseExpired) {
        return [{ results: [] }, { results: [] }, { results: [] }];
      }
      state.status = "processing";
      state.attempts++;
      state.leaseId = claim.values[0];
      state.leaseUntil = "synthetic active lease";
      leaseExpired = false;
      return [{ results: [] }, { results: [] }, { results: [{ ...state }] }];
    },
  };
  return { db, state, calls, interruption, expireLease: () => { leaseExpired = true; } };
}

for (const failure of ["select", "freeze-before-commit", "freeze-after-commit"]) {
  for (const frozen of [false, true]) {
    test(`D1 ${failure} failure retains ${frozen ? "frozen retry" : "first freeze"} lease and permits recovery`, async () => {
      const expectedDelivery = buildCustomerAcknowledgement(savedOrder(), config);
      const persisted = frozen ? JSON.stringify(expectedDelivery) : null;
      const fixture = d1ClaimFixture({ delivery: persisted, failure });
      const firstAttemptAt = fixture.state.firstAttemptAt;
      await assert.rejects(claimAcknowledgement(config, fixture.db), (error) => error === fixture.interruption);
      const retainedLease = fixture.state.leaseId;
      assert.equal(fixture.state.status, "processing");
      assert.ok(retainedLease);
      assert.ok(fixture.state.leaseUntil);
      assert.equal(fixture.state.attempts, 2);
      assert.equal(fixture.state.id, job().id);
      assert.equal(fixture.state.firstAttemptAt, firstAttemptAt);
      assert.equal(fixture.state.delivery, frozen || failure === "freeze-after-commit" ? JSON.stringify(expectedDelivery) : null);
      assert.equal(fixture.calls.some(({ sql }) => sql.includes("SET status='needs_review'")), false);
      assert.equal(await claimAcknowledgement(config, fixture.db), null, "active lease cannot be reclaimed");

      // A committed payload must survive an ambiguous write and config drift.
      const recoveryConfig = fixture.state.delivery === null ? config : { ...config, templateId: 999 };
      fixture.expireLease();
      const recovered = await claimAcknowledgement(recoveryConfig, fixture.db);
      assert.equal(recovered.id, fixture.state.id);
      assert.notEqual(recovered.leaseId, retainedLease);
      assert.equal(recovered.attempts, 3);
      assert.equal(recovered.firstAttemptAt, firstAttemptAt);
      assert.deepEqual(recovered.delivery, expectedDelivery);
      assert.equal(fixture.state.delivery, JSON.stringify(expectedDelivery));
    });
  }
}

for (const [description, options] of [
  ["malformed saved snapshot", { saved: { ...savedOrder(), customer: "{" } }],
  ["invalid saved order", { saved: { ...savedOrder(), amountPaise: 1 } }],
  ["missing saved order", { saved: null }],
  ["malformed frozen JSON", { delivery: "{" }],
  ["empty frozen JSON", { delivery: "" }],
]) {
  test(`D1 quarantines ${description} without replacing immutable job data`, async () => {
    const fixture = d1ClaimFixture(options);
    const before = { ...fixture.state };
    assert.equal(await claimAcknowledgement(config, fixture.db), null);
    assert.equal(fixture.state.status, "needs_review");
    assert.equal(fixture.state.leaseId, null);
    assert.equal(fixture.state.leaseUntil, null);
    assert.equal(fixture.state.id, before.id);
    assert.equal(fixture.state.firstAttemptAt, before.firstAttemptAt);
    assert.equal(fixture.state.delivery, before.delivery);
    assert.equal(fixture.calls.some(({ sql }) => sql.includes("SET delivery=")), false);
  });
}

test("D1 lost freeze fence returns no job without quarantining or sending", async () => {
  const fixture = d1ClaimFixture({ freezeMiss: true });
  assert.equal(await claimAcknowledgement(config, fixture.db), null);
  assert.equal(fixture.state.status, "processing");
  assert.equal(fixture.state.delivery, null);
  assert.equal(fixture.calls.some(({ sql }) => sql.includes("SET status='needs_review'")), false);
});

test("customer retry deadline is strict and rejects invalid or future clocks", () => {
  const now = Date.parse("2026-11-30T10:00:00Z");
  assert.equal(acknowledgementRetryAllowed(new Date(now - CUSTOMER_ACK_WINDOW_MS + 1).toISOString(), now), true);
  assert.equal(acknowledgementRetryAllowed(new Date(now - CUSTOMER_ACK_WINDOW_MS).toISOString(), now), false);
  assert.equal(acknowledgementRetryAllowed(new Date(now + 1).toISOString(), now), false);
  assert.equal(acknowledgementRetryAllowed("invalid", now), false);
});

test("missing customer config sends and claims nothing", async () => {
  await assert.rejects(processAcknowledgements({
    config: () => null,
    claim: async () => assert.fail("must not claim"),
    send: async () => assert.fail("must not send"),
    complete: async () => assert.fail("must not complete"),
  }), { status: 503 });
});

test("expired resumed jobs are flagged without a provider request", async () => {
  const expired = job({ firstAttemptAt: "2020-01-01T00:00:00Z" });
  const completed = [];
  let claims = 0;
  assert.deepEqual(await processAcknowledgements({
    config: () => config,
    claim: async () => claims++ ? null : expired,
    send: async () => assert.fail("must not send outside the window"),
    complete: async (...args) => completed.push(args),
  }), { processed: 1, accepted: 0 });
  assert.equal(completed[0][0], expired);
  assert.match(completed[0][1], /safe retry window/);
});

test("customer queue is bounded and retains provider IDs for accepted requests", async () => {
  const accepted = job();
  const completed = [];
  let sends = 0;
  assert.deepEqual(await processAcknowledgements({
    config: () => config,
    claim: async () => accepted,
    send: async (claimed, key) => {
      assert.equal(claimed, accepted);
      assert.equal(key, config.key);
      sends++;
      return { error: null, providerMessageId: "<synthetic@example.com>" };
    },
    complete: async (...args) => completed.push(args),
  }), { processed: 5, accepted: 5 });
  assert.equal(sends, 5);
  assert.equal(completed.length, 5);
  assert.equal(completed[0][2], "<synthetic@example.com>");
});

test("lost database acknowledgement stops processing and preserves the leased job for recovery", async () => {
  let claims = 0;
  await assert.rejects(processAcknowledgements({
    config: () => config,
    claim: async () => { claims++; return job(); },
    send: async () => ({ error: null, providerMessageId: "<synthetic@example.com>" }),
    complete: async () => { throw new Error("synthetic database interruption"); },
  }), /synthetic database interruption/);
  assert.equal(claims, 1);
});
