import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { CONSENT_MAX_AGE_MS } from "../src/lib/privacy-consent.ts";
import { META_PIXEL_ID, marketingPagePath, setMetaConsent, trackButtonClick, trackPageView } from "../src/lib/meta-pixel.ts";

let originals;
let scripts;
let cookies;
class Button {
  tagName = "BUTTON";
  dataset = {};
  excluded = false;
  disabled = false;
  closest(selector) { return selector.startsWith("button,") ? this : this.excluded ? this : null; }
  matches() { return this.disabled; }
}
beforeEach(() => {
  originals = { window: globalThis.window, document: globalThis.document, Element: globalThis.Element };
  scripts = [];
  cookies = [];
  globalThis.Element = Button;
  globalThis.window = { location: { hostname: "shop.example.com", pathname: "/" } };
  globalThis.document = {
    getElementById: (id) => scripts.find(script => script.id === id),
    createElement: () => ({ remove() { scripts.splice(scripts.indexOf(this), 1); } }),
    head: { appendChild: (script) => scripts.push(script) },
    set cookie(value) { cookies.push(value); },
  };
});
afterEach(() => {
  setMetaConsent(false);
  for (const [key, value] of Object.entries(originals)) {
    if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
  }
});
const grant = () => setMetaConsent(true, new Date().toISOString());
const queuedEvents = () => window.fbq?.queue.filter(args => ["track", "trackCustom"].includes(args[0])) ?? [];

// The real SDK stops draining its queue at revoke; a later queued grant cannot unlock it.
function loadConsentAwareSdk() {
  const pixel = window.fbq;
  const calls = [];
  let locked = false;
  function drain() {
    while (pixel.queue.length && !locked) pixel.callMethod(...pixel.queue.shift());
  }
  pixel.callMethod = (...args) => {
    if (args[0] === "consent") {
      calls.push(args);
      locked = args[1] === "revoke";
      if (!locked) drain();
    } else if (locked) pixel.queue.push(args);
    else calls.push(args);
  };
  drain();
  return calls;
}

test("first opt-in drains initialization and PageView without a consent lock", () => {
  grant();
  trackPageView("/");
  const calls = loadConsentAwareSdk();
  assert.ok(calls.some(args => args[0] === "init" && args[1] === META_PIXEL_ID));
  assert.ok(calls.some(args => args[0] === "track" && args[1] === "PageView"));
  assert.deepEqual(window.fbq.queue, []);
});

test("latest opt-in supersedes stale startup revokes before SDK loading", () => {
  grant();
  setMetaConsent(false);
  grant();
  grant();
  trackPageView("/");
  const calls = loadConsentAwareSdk();
  assert.equal(calls.filter(args => args[0] === "init").length, 1);
  assert.equal(calls.filter(args => args[1] === "PageView").length, 1);
  assert.equal(calls.some(args => args[1] === "revoke"), false);
  assert.deepEqual(window.fbq.queue, []);
});

test("withdrawal before SDK loading locks before initialization and permits later re-consent", () => {
  grant();
  trackPageView("/");
  setMetaConsent(false);
  const calls = loadConsentAwareSdk();
  assert.deepEqual(calls, [["consent", "revoke"]]);
  grant();
  trackPageView("/");
  assert.equal(calls.filter(args => args[0] === "init").length, 1);
  assert.equal(calls.filter(args => args[1] === "PageView").length, 1);
  assert.deepEqual(window.fbq.queue, []);
  setMetaConsent(false);
  trackButtonClick({ target: new Button() });
  assert.deepEqual(calls.at(-1), ["consent", "revoke"]);
});

test("no choice, rejection and expired consent never load the Pixel or queue events", () => {
  for (const [marketing, timestamp] of [[false, undefined], [true, new Date(Date.now() - CONSENT_MAX_AGE_MS - 1).toISOString()]]) {
    setMetaConsent(marketing, timestamp);
    trackPageView("/");
    trackButtonClick({ target: new Button() });
    assert.equal(window.fbq, undefined);
    assert.equal(scripts.length, 0);
  }
});

test("opt-in initializes the requested Pixel once and explicitly tracks public navigation", () => {
  grant();
  grant();
  trackPageView("/");
  trackPageView("/");
  window.location.pathname = "/cart";
  trackPageView("/cart");
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, "https://connect.facebook.net/en_US/fbevents.js");
  assert.equal(marketingPagePath("/products/groundnut"), "/products/groundnut");
  assert.deepEqual(window.fbq.queue.filter(args => args[0] === "init"), [["init", META_PIXEL_ID]]);
  assert.ok(window.fbq.queue.some(args => JSON.stringify(args) === JSON.stringify(["set", "autoConfig", false, META_PIXEL_ID])));
  assert.deepEqual(queuedEvents(), [["track", "PageView", { page_path: "/" }], ["track", "PageView", { page_path: "/cart" }]]);
});

test("button events exclude consent and disabled controls and never copy customer text", () => {
  grant();
  const button = new Button();
  button.dataset.analytics = "start_payment";
  button.textContent = "Synthetic Customer synthetic@example.com";
  trackButtonClick({ target: button });
  button.excluded = true;
  trackButtonClick({ target: button });
  button.excluded = false;
  button.disabled = true;
  trackButtonClick({ target: button });
  button.disabled = false;
  button.dataset.analytics = "synthetic@example.com";
  trackButtonClick({ target: button });
  assert.deepEqual(queuedEvents(), [
    ["trackCustom", "ButtonClick", { page_path: "/", button_name: "start_payment" }],
    ["trackCustom", "ButtonClick", { page_path: "/", button_name: "button" }],
  ]);
});

test("private and unknown routes never load or emit tracking", () => {
  for (const path of ["/admin", "/admin/orders", "/api/checkout", "/unknown", "/products/not-a-product", "/products/synthetic@example.com"]) {
    window.location.pathname = path;
    assert.equal(marketingPagePath(path), null);
    grant();
    trackPageView(path);
    trackButtonClick({ target: new Button() });
    assert.equal(scripts.length, 0);
    assert.deepEqual(queuedEvents(), []);
  }
});

test("withdrawal during SDK loading discards queued events and grants before the SDK can replay them", () => {
  grant();
  trackPageView("/");
  trackButtonClick({ target: new Button() });
  setMetaConsent(false);
  trackPageView("/");
  trackButtonClick({ target: new Button() });
  assert.deepEqual(queuedEvents(), []);
  assert.equal(window.fbq.queue.some(args => args[0] === "consent" && args[1] === "grant"), false);
  assert.deepEqual(window.fbq.queue[0], ["consent", "revoke"]);
  assert.ok(cookies.some(value => value.startsWith("_fbp=; Max-Age=0;")));
  assert.ok(cookies.some(value => value.startsWith("_fbc=; Max-Age=0;")));
});
