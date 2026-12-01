import { CONSENT_MAX_AGE_MS } from "./privacy-consent.ts";
import { products } from "../content/products.ts";

export const META_PIXEL_ID = "29348606174781422";
const SCRIPT_ID = "asal-meta-pixel";
const PUBLIC_PAGE_PATHS = new Set([
  "/", "/cart", "/checkout", "/credits", "/privacy", "/collections/wood-pressed-oils",
  ...products.map((product) => `/products/${product.id}`),
]);
type Pixel = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Pixel;
  loaded: boolean;
  version: string;
};
declare global {
  interface Window { fbq?: Pixel; _fbq?: Pixel }
}

let allowedUntil = 0;
let lastPageView: string | null = null;

/** Never collect private routes, query strings, fragments or checkout form values. */
export function marketingPagePath(pathname: string): string | null {
  return PUBLIC_PAGE_PATHS.has(pathname) ? pathname : null;
}

export function clearMetaCookies() {
  const hostname = window.location.hostname;
  const parts = hostname.split(".");
  const domains = new Set(["", hostname, ...parts.slice(0, -1).map((_, index) => `.${parts.slice(index).join(".")}`)]);
  for (const name of ["_fbp", "_fbc"]) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${domain ? `; Domain=${domain}` : ""}`;
    }
  }
}

export function setMetaConsent(marketing: boolean, updatedAt?: string) {
  const expires = updatedAt ? Date.parse(updatedAt) + CONSENT_MAX_AGE_MS : 0;
  const allowed = marketing && expires > Date.now() && marketingPagePath(window.location.pathname) !== null;
  allowedUntil = allowed ? expires : 0;
  // Only the latest consent choice may reach a slow SDK. A queued revoke locks
  // Meta's queue before it can process a subsequent queued grant.
  if (window.fbq?.queue) window.fbq.queue = window.fbq.queue.filter((args) =>
    args[0] !== "consent" && (allowed || (args[0] !== "track" && args[0] !== "trackCustom")));
  if (!allowed) {
    lastPageView = null;
    // If it is still loading, revoke before even the queued initialization.
    if (window.fbq && !window.fbq.callMethod) window.fbq.queue.unshift(["consent", "revoke"]);
    else window.fbq?.("consent", "revoke");
    clearMetaCookies();
    return;
  }
  if (!window.fbq) {
    const pixel = function (...args: unknown[]) {
      if (pixel.callMethod) pixel.callMethod(...args);
      else pixel.queue.push(args);
    } as Pixel;
    pixel.queue = [];
    pixel.push = pixel;
    pixel.loaded = true;
    pixel.version = "2.0";
    window.fbq = pixel;
    window._fbq = pixel;
    // Keep events explicit: no automatic form scraping, matching, or button text.
    pixel("set", "autoConfig", false, META_PIXEL_ID);
    pixel("init", META_PIXEL_ID);
  }
  window.fbq("consent", "grant");
  if (!document.getElementById(SCRIPT_ID)) {
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    script.onerror = () => script.remove();
    document.head.appendChild(script);
  }
}

function canTrack() {
  if (Date.now() < allowedUntil && marketingPagePath(window.location.pathname)) return true;
  if (allowedUntil) setMetaConsent(false);
  return false;
}

export function trackPageView(pathname: string) {
  const path = marketingPagePath(pathname);
  if (!canTrack() || !path || lastPageView === path) return;
  lastPageView = path;
  window.fbq?.("track", "PageView", { page_path: path });
}

export function trackButtonClick(event: MouseEvent) {
  if (!canTrack() || !(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>("button, a[href], [role='button'], input[type='submit'], input[type='button']");
  if (!button || button.closest("[data-consent-control], [data-no-tracking], fieldset:disabled") ||
    button.matches(":disabled, [aria-disabled='true']")) return;
  // Only developer-supplied names; never send visible text, hrefs, input values or aria-labels.
  const name = button.dataset.analytics;
  window.fbq?.("trackCustom", "ButtonClick", {
    page_path: marketingPagePath(window.location.pathname),
    button_name: name && /^[a-z][a-z0-9_]{0,63}$/.test(name) ? name : button.tagName.toLowerCase(),
  });
}
