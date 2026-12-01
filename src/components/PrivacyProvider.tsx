"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, Suspense, useContext, useEffect, useState, type ReactNode } from "react";
import { CONSENT_MAX_AGE_MS, CONSENT_STORAGE_KEY, parseCookieConsent, PRIVACY_POLICY_VERSION, type CookieConsent } from "@/lib/privacy-consent";
import { marketingPagePath, setMetaConsent, trackButtonClick, trackPageView } from "@/lib/meta-pixel";
import { Modal } from "./Modal";

type PrivacyContextValue = {
  marketing: boolean;
  setMarketing: (allowed: boolean) => void;
  openSettings: () => void;
};
const PrivacyContext = createContext<PrivacyContextValue | null>(null);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [consent, setConsent] = useState<CookieConsent | null>(null);
  const [ready, setReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState("");

  useEffect(() => {
    function read() {
      let stored: CookieConsent | null = null;
      try { stored = parseCookieConsent(localStorage.getItem(CONSENT_STORAGE_KEY)); } catch { /* Optional storage may be unavailable. */ }
      setMetaConsent(stored?.marketing ?? false, stored?.updatedAt);
      setConsent(stored);
      setReady(true);
    }
    read();
    function sync(event: StorageEvent) {
      if (event.key === CONSENT_STORAGE_KEY || event.key === null) read();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (!consent) return;
    // Timers have a 32-bit limit. Recheck daily, and immediately on returning to the tab.
    function expire() {
      if (consent && !parseCookieConsent(JSON.stringify(consent))) {
        setMetaConsent(false);
        setConsent(null);
      }
    }
    const timer = window.setInterval(expire, Math.min(CONSENT_MAX_AGE_MS, 86_400_000));
    window.addEventListener("focus", expire);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", expire); };
  }, [consent]);

  function setMarketing(marketing: boolean) {
    const next: CookieConsent = { version: 1, policyVersion: PRIVACY_POLICY_VERSION, marketing, updatedAt: new Date().toISOString() };
    // Revoke synchronously, including when the customer withdraws consent at checkout.
    setMetaConsent(marketing, next.updatedAt);
    setConsent(next);
    setReady(true);
    setSettingsOpen(false);
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
      setStorageWarning("");
    } catch { setStorageWarning("Your choice applies during this visit. Your browser couldn’t save it for next time."); }
  }

  return <PrivacyContext.Provider value={{ marketing: consent?.marketing ?? false, setMarketing, openSettings: () => setSettingsOpen(true) }}>
    {children}
    <Suspense fallback={null}>
      <PrivacyControls ready={ready} consent={consent} settingsOpen={settingsOpen} onClose={() => setSettingsOpen(false)} storageWarning={storageWarning} />
    </Suspense>
  </PrivacyContext.Provider>;
}

function PrivacyControls({ ready, consent, settingsOpen, onClose, storageWarning }: {
  ready: boolean; consent: CookieConsent | null; settingsOpen: boolean; onClose: () => void; storageWarning: string;
}) {
  const pathname = usePathname();
  const { setMarketing, openSettings } = usePrivacy();
  const publicPage = marketingPagePath(pathname) !== null;

  useEffect(() => {
    const allowed = publicPage && consent?.marketing === true;
    setMetaConsent(allowed, consent?.updatedAt);
    if (!allowed) return;
    trackPageView(pathname);
    document.addEventListener("click", trackButtonClick, true);
    return () => document.removeEventListener("click", trackButtonClick, true);
  }, [pathname, publicPage, consent]);

  if (!ready || !publicPage) return null;
  return <div data-consent-control>
    {!consent && !settingsOpen ? <section className="cookie-banner" aria-label="Cookie choices">
      <div><h2>Your privacy, your choice.</h2>
        <p>We use essential storage to remember your bag and privacy choices. With your permission, Meta marketing cookies help us measure ads and show relevant Asal offers. <Link href="/privacy">Read our privacy policy</Link>.</p>
      </div>
      <div className="cookie-actions">
        <button type="button" className="button cookie-choice" onClick={() => setMarketing(false)}>Reject marketing</button>
        <button type="button" className="button cookie-choice" onClick={() => setMarketing(true)}>Allow marketing</button>
        <button type="button" className="cookie-settings-link" onClick={openSettings}>Manage preferences</button>
      </div>
    </section> : <button type="button" className="cookie-settings-trigger" onClick={openSettings}>Cookie settings</button>}
    {storageWarning && <p className="cookie-storage-warning" role="status">{storageWarning}</p>}
    {settingsOpen && <CookiePreferences marketing={consent?.marketing ?? false} onSave={setMarketing} onClose={onClose} />}
  </div>;
}

function CookiePreferences({ marketing, onSave, onClose }: { marketing: boolean; onSave: (marketing: boolean) => void; onClose: () => void }) {
  const [choice, setChoice] = useState(marketing);
  return <Modal title="Cookie preferences" onClose={onClose} className="cookie-preferences">
    <div data-consent-control>
      <p className="eyebrow">YOUR PRIVACY</p><h2>Cookie preferences</h2>
      <p>Choose how we use browser storage. You can shop and order with marketing turned off.</p>
      <div className="cookie-category"><strong>Essential storage · Always active</strong><p>Remembers your bag and cookie choices, and supports secure checkout and owner sign-in.</p></div>
      <label className="privacy-check cookie-category"><input type="checkbox" checked={choice} onChange={(event) => setChoice(event.target.checked)} data-autofocus />
        <span><strong>Marketing cookies · Optional</strong><span>Allow Meta Pixel to measure page views and button clicks, measure advertising performance and help show relevant offers on Meta services.</span></span>
      </label>
      <p><Link href="/privacy">Read the privacy &amp; cookie policy</Link>. You can change this choice at any time.</p>
      <div className="cookie-preferences-actions"><button type="button" className="button cookie-choice" onClick={() => onSave(false)}>Reject marketing</button><button type="button" className="button button-green" onClick={() => onSave(choice)}>Save preferences</button></div>
    </div>
  </Modal>;
}

export function usePrivacy() {
  const value = useContext(PrivacyContext);
  if (!value) throw new Error("usePrivacy must be used within PrivacyProvider");
  return value;
}
