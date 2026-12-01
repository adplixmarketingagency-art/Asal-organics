export const PRIVACY_POLICY_VERSION = "2026-12-01";
export const CONSENT_STORAGE_KEY = "asal:privacy-consent:v1";
export const CONSENT_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;

export type CookieConsent = {
  version: 1;
  policyVersion: typeof PRIVACY_POLICY_VERSION;
  marketing: boolean;
  updatedAt: string;
};

export type OrderConsent = {
  privacyAccepted: true;
  policyVersion: typeof PRIVACY_POLICY_VERSION;
  marketing: boolean;
  recordedAt: string;
};

export function parseCookieConsent(raw: string | null, now = Date.now()): CookieConsent | null {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const consent = value as Record<string, unknown>;
    if (consent.version !== 1 || consent.policyVersion !== PRIVACY_POLICY_VERSION ||
      typeof consent.marketing !== "boolean" || typeof consent.updatedAt !== "string") return null;
    const time = Date.parse(consent.updatedAt);
    if (!Number.isFinite(time) || time > now || now - time >= CONSENT_MAX_AGE_MS) return null;
    return { version: 1, policyVersion: PRIVACY_POLICY_VERSION, marketing: consent.marketing, updatedAt: consent.updatedAt };
  } catch { return null; }
}

/** Only an explicit acknowledgement of the current notice is accepted. Stamp it on the server. */
export function readOrderConsent(value: unknown, now = new Date()): OrderConsent | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const consent = value as Record<string, unknown>;
  if (consent.privacyAccepted !== true || consent.policyVersion !== PRIVACY_POLICY_VERSION ||
    typeof consent.marketing !== "boolean") return null;
  return { privacyAccepted: true, policyVersion: PRIVACY_POLICY_VERSION,
    marketing: consent.marketing, recordedAt: now.toISOString() };
}
