import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import ts from "typescript";

// Run only in the parent-provided isolated VM: no external network, allowlisted
// environment, read-only checkout/toolchain, scratch HOME/TMPDIR and hard process,
// memory and wall-clock limits. Test timeouts are not a substitute for that VM.
// No generated modules are written to the checkout; no provider is contacted.
const root = fileURLToPath(new URL("../", import.meta.url));
const ceiling = 256 * 1024;
const origin = "https://store.example";
const connectingIp = "192.0.2.17";
const fixtureKey = "synthetic-runtime-regression-key";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const signature = (bytes) => createHmac("sha256", fixtureKey).update(bytes).digest("hex");

function source(path) {
  return readFileSync(resolve(root, path), "utf8");
}

function transpile(path) {
  const result = ts.transpileModule(source(path), {
    fileName: path,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    reportDiagnostics: true,
  });
  assert.deepEqual(result.diagnostics, [], `Transpilation diagnostics for ${path}`);
  return result.outputText;
}

// Only the generated OpenNext adapter is replaced. worker.js and both helper
// modules below are loaded from the actual checkout, without rewriting imports.
// CustomRequest mirrors installed @opennextjs/cloudflare/dist/cli/templates/
// init.js: initRuntime(), including its mutation of init.body on every request.
const adapterFixture = `
import stream from "node:stream";
import { AsyncLocalStorage } from "node:async_hooks";

const context = new AsyncLocalStorage();
Object.defineProperty(globalThis, Symbol.for("__cloudflare-context__"), {
  get() { return context.getStore(); },
});
let initialized = false;
export const state = { calls: 0 };
export const syncError = new Error("synthetic downstream synchronous failure");
export const asyncError = new Error("synthetic downstream asynchronous failure");
export class DOQueueHandler {}
export class DOShardedTagCache {}
export class BucketCachePurge {}

function installRequestWrapper() {
  if (initialized) return;
  initialized = true;
  const CustomRequest = class extends globalThis.Request {
    constructor(input, init) {
      if (init) {
        delete init.cache;
        Object.defineProperty(init, "body", {
          value: init.body instanceof stream.Readable ? ReadableStream.from(init.body) : init.body,
        });
      }
      super(input, init);
    }
  };
  Object.assign(globalThis, { Request: CustomRequest });
}

export default {
  fetch(request, env, ctx) {
    state.calls++;
    const wrappedBeforeAdapter = initialized && request instanceof globalThis.Request;
    installRequestWrapper();
    const path = new URL(request.url).pathname;
    if (path === "/throw-sync") throw syncError;
    if (path === "/throw-async") return Promise.reject(asyncError);
    return context.run({ env, ctx, cf: request.cf }, async () => {
      const bytes = new Uint8Array(await request.arrayBuffer());
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(${JSON.stringify(fixtureKey)}),
        { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
      const hex = request.headers.get("x-razorpay-signature");
      const hmacValid = hex !== null && await crypto.subtle.verify("HMAC", key,
        Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16)), bytes);
      return Response.json({
        calls: state.calls,
        wrappedBeforeAdapter,
        colo: request.cf?.colo ?? null,
        contextColo: globalThis[Symbol.for("__cloudflare-context__")]?.cf?.colo ?? null,
        connectingIp: request.headers.get("cf-connecting-ip"),
        signature: hex,
        contentType: request.headers.get("content-type"),
        method: request.method,
        url: request.url,
        length: bytes.byteLength,
        sha256: Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join(""),
        bytes: bytes.length <= 256 ? Array.from(bytes) : null,
        hmacValid,
        envPreserved: env.marker === "fixture-env",
        ctxPreserved: typeof ctx.waitUntil === "function",
      }, { headers: { "x-adapter-reached": "yes" } });
    });
  },
};
`;

const harnessFixture = `
import worker from "../worker.js";
import { state, syncError, asyncError } from "../.open-next/worker.js";

export default {
  async fetch(request, _env, ctx) {
    const path = new URL(request.url).pathname;
    const env = { marker: "fixture-env" };
    if (path === "/__state") return Response.json(state);
    if (path === "/__declared-oversize" || path === "/__stream-oversize" || path === "/__understated-oversize") {
      let pulls = 0;
      let cancelled = false;
      const declared = path === "/__declared-oversize";
      const body = new ReadableStream({
        pull(controller) {
          pulls++;
          controller.enqueue(new Uint8Array(pulls === 1 ? ${ceiling} : 1));
          // Finite even if the guard regresses and reads the entire stream.
          if (pulls === 2) controller.close();
        },
        cancel() { cancelled = true; },
      }, { highWaterMark: 0 });
      const headers = new Headers({ "cf-connecting-ip": request.headers.get("cf-connecting-ip") });
      if (declared) headers.set("content-length", String(${ceiling + 1}));
      if (path === "/__understated-oversize") headers.set("content-length", "1");
      const input = new Request(${JSON.stringify(`${origin}/api/webhooks/razorpay`)}, {
        method: "POST", body, headers, cf: request.cf,
      });
      const before = state.calls;
      const response = await worker.fetch(input, env, ctx);
      return Response.json({
        status: response.status,
        payload: await response.json(),
        cacheControl: response.headers.get("cache-control"),
        adapterReached: response.headers.get("x-adapter-reached"),
        before, after: state.calls, pulls, cancelled,
      });
    }
    if (path === "/throw-sync" || path === "/throw-async") {
      const expected = path === "/throw-sync" ? syncError : asyncError;
      const before = state.calls;
      // Observe outside the actual entry point; require rejection with the
      // identical adapter error, rather than merely accepting any HTTP 500.
      try {
        const response = await worker.fetch(request, env, ctx);
        return Response.json({ rejected: false, status: response.status, before, after: state.calls });
      } catch (error) {
        return Response.json({ rejected: true, sameError: error === expected,
          message: error.message, before, after: state.calls });
      }
    }
    return worker.fetch(request, env, ctx);
  },
};
`;

test("real Worker guard preserves Cloudflare requests and bounds adapter delegation in workerd", {
  timeout: 60_000,
  concurrency: false,
}, async (t) => {
  const module = (path, contents) => ({ type: "ESModule", path: resolve(root, path), contents });
  let outboundCalls = 0;
  const mf = new Miniflare(convertV4MiniflareOptions({
    name: "worker-request-runtime-regression",
    rootPath: root,
    modulesRoot: root,
    modules: [
      module("tests/__worker_request_runtime_harness.mjs", harnessFixture),
      module("worker.js", source("worker.js")),
      module("src/lib/worker-request.ts", transpile("src/lib/worker-request.ts")),
      module("src/lib/request-body.ts", transpile("src/lib/request-body.ts")),
      module(".open-next/worker.js", adapterFixture),
    ],
    compatibilityDate: "2026-11-02",
    compatibilityFlags: ["nodejs_compat"],
    host: "127.0.0.1",
    port: 0,
    cf: { colo: "MAA", country: "IN" }, // Bypass Miniflare's remote cf discovery/cache.
    stripCfConnectingIp: false,
    telemetry: { enabled: false },
    unsafeLocalExplorer: false,
    unsafeRuntimeEnv: {},
    resourceTmpPath: tmpdir(), // The VM must supply a scratch-local TMPDIR.
    outboundService() {
      outboundCalls++;
      throw new Error("Unexpected outbound fetch in worker guard fixture");
    },
  }));
  t.after(async () => {
    try {
      await mf.dispose();
    } finally {
      assert.equal(outboundCalls, 0, "fixture must never attempt external fetches");
    }
  });

  const dispatch = (path, init = {}) => mf.dispatchFetch(`${origin}${path}`, {
    ...init,
    cf: { colo: "MAA", country: "IN" },
    headers: { "cf-connecting-ip": connectingIp, ...init.headers },
  });
  const calls = async () => (await (await dispatch("/__state")).json()).calls;

  await t.test("raw bytes, cf.colo, headers and HMAC survive consecutive requests and CustomRequest installation", {
    timeout: 10_000,
  }, async () => {
    // Binary values and significant whitespace catch text decode/re-encode bugs.
    const text = new TextEncoder().encode('{ "note": "தமிழ்", "event": "fixture" }\r\n');
    const bytes = new Uint8Array([...text, 0, 255, 128, 13, 10]);
    const path = "/api/webhooks/razorpay?source=fixture";
    for (let index = 0; index < 3; index++) {
      const response = await dispatch(path, {
        method: "POST", body: bytes,
        headers: { "content-type": "application/octet-stream", "x-razorpay-signature": signature(bytes) },
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("x-adapter-reached"), "yes");
      const result = await response.json();
      assert.equal(result.calls, index + 1, "each accepted request delegates exactly once");
      assert.equal(result.wrappedBeforeAdapter, index > 0);
      assert.equal(result.colo, "MAA");
      assert.equal(result.contextColo, "MAA");
      assert.equal(result.connectingIp, connectingIp);
      assert.equal(result.signature, signature(bytes));
      assert.equal(result.contentType, "application/octet-stream");
      assert.equal(result.method, "POST");
      assert.equal(result.url, `${origin}${path}`);
      assert.equal(result.length, bytes.length);
      assert.deepEqual(result.bytes, Array.from(bytes));
      assert.equal(result.sha256, digest(bytes));
      assert.equal(result.hmacValid, true);
      assert.equal(result.envPreserved, true);
      assert.equal(result.ctxPreserved, true);
    }
  });

  await t.test("the exact 256 KiB boundary delegates once with intact bytes", { timeout: 10_000 }, async () => {
    const bytes = Buffer.alloc(ceiling, 0xa5);
    const before = await calls();
    const response = await dispatch("/boundary", {
      method: "POST", body: bytes, headers: { "x-razorpay-signature": signature(bytes) },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-adapter-reached"), "yes");
    const result = await response.json();
    assert.equal(result.calls, before + 1);
    assert.equal(result.length, ceiling);
    assert.equal(result.sha256, digest(bytes));
    assert.equal(result.hmacValid, true);
    assert.equal(result.colo, "MAA");
    assert.equal(result.wrappedBeforeAdapter, true);
  });

  await t.test("oversized declared, missing-length and understated streams never reach the adapter", {
    timeout: 10_000,
  }, async () => {
    for (const path of ["/__declared-oversize", "/__stream-oversize", "/__understated-oversize"]) {
      const before = await calls();
      const response = await dispatch(path);
      assert.equal(response.status, 200, "harness must complete its observation");
      const result = await response.json();
      assert.equal(result.status, 413, path);
      assert.deepEqual(result.payload, { error: "Request is too large." });
      assert.equal(result.cacheControl, "no-store");
      assert.equal(result.adapterReached, null);
      assert.equal(result.before, before);
      assert.equal(result.after, before);
      assert.equal(await calls(), before);
      assert.equal(result.pulls, path === "/__declared-oversize" ? 0 : 2);
      if (path === "/__declared-oversize") assert.equal(result.cancelled, true);
    }
  });

  await t.test("downstream synchronous throws and rejected promises escape unchanged, never as body errors", {
    timeout: 10_000,
  }, async () => {
    for (const [path, message] of [
      ["/throw-sync", "synthetic downstream synchronous failure"],
      ["/throw-async", "synthetic downstream asynchronous failure"],
    ]) {
      const before = await calls();
      const response = await dispatch(path, { method: "POST", body: new Uint8Array([0, 255, 10]) });
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.rejected, true, "the real Worker must reject instead of returning 400/413");
      assert.equal(result.sameError, true, "preserve the adapter error identity");
      assert.equal(result.message, message);
      assert.equal(result.before, before);
      assert.equal(result.after, before + 1);
      assert.equal(await calls(), before + 1);
    }
  });
});
