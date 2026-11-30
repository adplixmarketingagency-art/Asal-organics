import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { boundWorkerRequest } from "../src/lib/worker-request.ts";

const url = "https://store.example/api/webhooks/razorpay";
const ceiling = 256 * 1024;

test("bodyless requests pass through without reconstruction", async () => {
  const request = new Request(url);
  assert.equal(await boundWorkerRequest(request), request);
});

test("bounded webhook bytes, signature, method and URL survive the outer guard", async () => {
  const bytes = new TextEncoder().encode('{ "event": "payment.captured", "note": "தமிழ்" }\r\n');
  const signature = createHmac("sha256", "synthetic-key").update(bytes).digest("hex");
  const original = new Request(`${url}?source=provider`, {
    method: "POST", body: bytes,
    headers: { "Content-Type": "application/json", "x-razorpay-signature": signature, "cf-connecting-ip": "192.0.2.17" },
  });
  const result = await boundWorkerRequest(original);
  assert.ok(result instanceof Request);
  assert.equal(result.method, original.method);
  assert.equal(result.url, original.url);
  assert.equal(result.headers.get("x-razorpay-signature"), signature);
  assert.equal(result.headers.get("cf-connecting-ip"), "192.0.2.17");
  const reconstructed = new Uint8Array(await result.arrayBuffer());
  assert.deepEqual(reconstructed, bytes);
  assert.equal(createHmac("sha256", "synthetic-key").update(reconstructed).digest("hex"), signature);
});

test("the exact outer ceiling remains accepted", async () => {
  const result = await boundWorkerRequest(new Request(url, { method: "POST", body: new Uint8Array(ceiling) }));
  assert.ok(result instanceof Request);
  assert.equal((await result.arrayBuffer()).byteLength, ceiling);
});

test("oversized declared requests are cancelled without reading their stream", async () => {
  let cancelled = false;
  let pulled = false;
  const body = new ReadableStream({
    pull() { pulled = true; },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });
  const result = await boundWorkerRequest(new Request(url, {
    method: "POST", body, duplex: "half", headers: { "Content-Length": String(ceiling + 1) },
  }));
  assert.ok(result instanceof Response);
  assert.equal(result.status, 413);
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.equal(cancelled, true);
  assert.equal(pulled, false);
});

test("an absent or understated length does not bypass the streaming ceiling", async () => {
  for (const declared of [undefined, "1"]) {
    let cancelled = false;
    let chunks = 0;
    const body = new ReadableStream({
      pull(controller) { chunks++; controller.enqueue(new Uint8Array(ceiling / 2)); },
      cancel() { cancelled = true; },
    }, { highWaterMark: 0 });
    const result = await boundWorkerRequest(new Request(url, {
      method: "POST", body, duplex: "half", headers: declared ? { "Content-Length": declared } : {},
    }));
    assert.ok(result instanceof Response);
    assert.equal(result.status, 413);
    assert.equal(cancelled, true);
    assert.equal(chunks, 3);
  }
});

test("a failed body stream is rejected before reaching the adapter", async () => {
  const body = new ReadableStream({ start(controller) { controller.error(new Error("synthetic-private-detail")); } });
  const result = await boundWorkerRequest(new Request(url, { method: "POST", body, duplex: "half" }));
  assert.ok(result instanceof Response);
  assert.equal(result.status, 400);
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.deepEqual(await result.json(), { error: "Invalid request body." });
});
