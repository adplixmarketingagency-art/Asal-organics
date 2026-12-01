"use client";

import Link from "next/link";
import { usePrivacy } from "./PrivacyProvider";

export function CheckoutPrivacyConsent({ accepted, onChange, error }: { accepted: boolean; onChange: (accepted: boolean) => void; error: string }) {
  const { marketing, setMarketing, openSettings } = usePrivacy();
  return <div className="checkout-privacy" data-consent-control>
    <label className="privacy-check"><input type="checkbox" name="privacyAccepted" checked={accepted} onChange={(event) => onChange(event.target.checked)} required aria-invalid={Boolean(error)} aria-describedby={error ? "privacy-consent-error" : undefined} />
      <span>I have read the <Link href="/privacy" target="_blank" rel="noopener noreferrer">privacy policy</Link> and agree to Asal using my contact and delivery details to process my order or custom request. <strong>(Required)</strong></span>
    </label>
    {error && <p id="privacy-consent-error" className="privacy-error" role="alert">{error}</p>}
    <label className="privacy-check"><input type="checkbox" name="marketingConsent" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} />
      <span>Allow marketing cookies and the use of my browsing activity for ad measurement and personalised Asal offers through Meta. <strong>(Optional)</strong></span>
    </label>
    <p>You can order without marketing consent. <button type="button" onClick={openSettings}>Cookie settings</button></p>
  </div>;
}
