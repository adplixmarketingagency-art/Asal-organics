import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandWordmark } from "@/components/BrandWordmark";
import { PRIVACY_POLICY_VERSION } from "@/lib/privacy-consent";
import { publicPageMetadata, siteName } from "@/lib/seo";

export const metadata = publicPageMetadata(
  `Privacy & cookies | ${siteName}`,
  "How Asal Iyarkai Angadi uses order details, browser storage and optional Meta marketing cookies, and how to manage your choices.",
  "/privacy",
);

export default function PrivacyPage() {
  return <div className="commerce-page">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="commerce-header section-wrap">
      <Link href="/" className="brand" aria-label={`${siteName} home`}><BrandWordmark /></Link>
      <Link href="/" className="text-link"><ArrowLeft size={16} />Back to the store</Link>
    </header>
    <main id="main" className="privacy-content section-wrap">
      <p className="eyebrow">YOUR INFORMATION &amp; YOUR CHOICES</p>
      <h1>Privacy &amp; cookie policy</h1>
      <p>Effective December 1, 2026 · Policy version {PRIVACY_POLICY_VERSION}</p>
      <p>This notice explains how {siteName} (“Asal”, “we”, “us”) uses information when you browse our store, place an order or save a custom masala request.</p>
      <section aria-labelledby="privacy-orders"><h2 id="privacy-orders">Information used for your order</h2>
        <p>We collect the name, email, mobile number, delivery address, items and recipe details you submit to review checkout, process payment, fulfil orders, respond to requests and send order-related updates. Email is optional for custom masala requests. Before you continue, we ask you to acknowledge this policy and agree to this use of your details.</p>
        <p>Delivery details and custom recipe drafts stay in memory in your browser during your visit. A live payment checkout or a saved custom request records your details with the store, together with your privacy acknowledgement, policy version, marketing choice and the time recorded by our server. The owner can view order and custom request details in the private owner desk.</p>
      </section>
      <section aria-labelledby="privacy-sharing"><h2 id="privacy-sharing">Payments, delivery and service providers</h2>
        <p>Opening Razorpay checkout shares your name, email and mobile number with Razorpay. Your card, UPI or bank credentials are handled by the payment provider, rather than collected in Asal’s order form. Payment references and verification results are used to confirm your order.</p>
        <p>We use hosting, order storage and communication providers to run the store and send order updates. Where needed to fulfil your order, relevant contact and delivery information is shared with delivery providers. These order-related uses are separate from optional advertising consent.</p>
        <p>If you choose to open WhatsApp for a custom request, a recipe draft opens there for you to review and send. We do not put your delivery address in that link. Your use of Razorpay, WhatsApp and Meta services is also subject to their own privacy notices.</p>
      </section>
      <section aria-labelledby="privacy-storage"><h2 id="privacy-storage">Essential cookies and browser storage</h2>
        <p>Essential storage remembers your shopping bag and privacy preferences and supports checkout and secure owner sign-in. Your contact and delivery form fields are not saved in local storage by the store. Rejecting marketing does not disable these essential functions.</p>
        <p>We remember your cookie choice in this browser for up to 180 days, unless you change it, clear browser storage or we update this policy. If browser storage is blocked, your choice applies during the current visit and you may be asked again next time.</p>
      </section>
      <section aria-labelledby="privacy-marketing"><h2 id="privacy-marketing">Optional marketing and Meta Pixel</h2>
        <p>Only if you allow marketing, we load Meta Pixel (ID 29348606174781422) on public store pages. It measures page views and button or link clicks to help us understand advertising performance and show relevant Asal offers through Meta services. We do not load it on the owner desk.</p>
        <p>Meta may receive browser and device information, page URLs, IP address and cookie identifiers, and may associate activity with its services for measurement and personalised advertising. Marketing cookies may include <code>_fbp</code> and <code>_fbc</code>. We disable the Pixel’s automatic configuration and do not include your form values, contact details, delivery address or recipe notes in our explicit tracking events. Avoid including personal information in page URLs.</p>
        <p>Marketing is optional and is not required to browse or order. This choice does not subscribe you to promotional email, SMS or WhatsApp messages. Read <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noopener noreferrer">Meta’s privacy policy</a> for its processing and privacy controls.</p>
      </section>
      <section aria-labelledby="privacy-choices"><h2 id="privacy-choices">Change or withdraw your choice</h2>
        <p>Use <strong>Cookie settings</strong>, available on public store pages, to turn marketing on or off. Withdrawing consent stops future Pixel events from our integration and clears accessible Meta marketing cookies for this site. It does not undo information already sent to Meta; use Meta’s privacy controls for that information. Clearing browser storage resets your saved choice.</p>
      </section>
      <section aria-labelledby="privacy-retention"><h2 id="privacy-retention">Retention and privacy requests</h2>
        <p>Order records, payment references, customer requests and associated acknowledgements are retained as needed to fulfil orders, support customers, resolve disputes and meet applicable accounting or recordkeeping obligations. Browser drafts disappear when the visit ends or the page is refreshed; the shopping bag remains until it is updated, cleared or browser storage is removed.</p>
        <p>For questions, access, correction, deletion or withdrawal requests about information held by Asal, <a href="https://wa.me/917305597782" target="_blank" rel="noopener noreferrer">contact the store on WhatsApp at +91 73055 97782</a>. Include an order or request reference if you have one. Some records may need to be retained to meet applicable obligations.</p>
      </section>
    </main>
  </div>;
}
