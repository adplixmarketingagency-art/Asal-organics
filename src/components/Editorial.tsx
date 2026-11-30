import { ArrowUpRight, ChevronDown, Instagram, Leaf } from "lucide-react";
import Script from "next/script";
import { KolamDivider } from "./Kolam";
import { foodLabelReview } from "@/content/food-labels";

const instagramProfile = "https://www.instagram.com/asal_organics_/";
const instagramReel = "https://www.instagram.com/reel/Df9gDMqOagl/";

const faqs = [
  { question: "Which pack sizes are available?", answer: "Use the pack selector on each product to see its sizes and prices." },
  { question: "How are pack prices calculated?", answer: "Prices are proportional to the listed litre or kilogram price and rounded up to a whole rupee." },
  { question: "How do I place an order?", answer: "Choose a pack, add it to your bag, enter your delivery details, and continue to secure checkout. Payment and delivery eligibility are confirmed before an order is placed." },
  { question: "What are the tax and delivery charges?", answer: "Listed product prices include 5% GST, shown separately in the checkout breakdown and not added again. Delivery is ₹49 per order." },
  { question: "Where can I find product label details?", answer: `${foodLabelReview.notice} ${foodLabelReview.imageNotice}` },
  { question: "Are the products certified organic?", answer: foodLabelReview.brandNotice },
];

export function NammalvarStory({ onGuide }: { onGuide: () => void }) {
  return <section className="story-band" id="our-way" aria-labelledby="nammalvar-title">
      <div className="story-inner section-wrap">
        <figure className="story-photograph">
          <img src="/images/heritage/nammalvar.webp" alt="G. Nammalvar holding a wooden plough in a field" width="778" height="434" loading="lazy" decoding="async" />
          <figcaption>
            <strong>G. Nammalvar · 1938–2013</strong>
          </figcaption>
        </figure>
        <div className="story-copy">
          <h2 id="nammalvar-title">G. Nammalvar</h2>
          <p>A Tamil natural-farming advocate, remembered for his contribution to Tamil Nadu’s farming heritage.</p>
          <p className="story-tamil" lang="ta">அன்றாட உணவில், நம் பாரம்பரியம்.</p>
          <button className="text-link" onClick={onGuide}>Shop products <ArrowUpRight size={19} /></button>
          <p className="story-context">An editorial remembrance, not an endorsement or affiliation.</p>
        </div>
      </div>
    </section>;
}

export function Editorial() {
  return <>
    <KolamDivider className="editorial-divider" />
    <section className="instagram-section" id="instagram" aria-labelledby="instagram-title">
      <div className="instagram-inner section-wrap">
        <div className="instagram-copy">
          <p className="instagram-handle">@asal_organics_</p>
          <h2 id="instagram-title">Asal, on Instagram</h2>
          <p>Watch this reel, then follow along on Instagram.</p>
          <a className="instagram-follow" href={instagramProfile} target="_blank" rel="noopener noreferrer">
            <Instagram size={18} aria-hidden="true" /> Follow @asal_organics_ <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </div>
        <div className="instagram-reel" role="region" aria-label="Asal Organics Instagram reel">
          <blockquote className="instagram-media" data-instgrm-permalink={instagramReel} data-instgrm-version="14">
            <a href={instagramReel} target="_blank" rel="noopener noreferrer">Watch this reel on Instagram</a>
          </blockquote>
        </div>
      </div>
      <Script src="https://www.instagram.com/embed.js" strategy="lazyOnload" />
    </section>
    <section className="faq-section section-wrap" id="questions">
      <div className="faq-intro"><h2>Good to know</h2><span className="faq-leaf" aria-hidden="true"><Leaf size={54} strokeWidth={1} /></span></div>
      <div className="faq-list">{faqs.map(({ question, answer }) => <details key={question}><summary>{question}<ChevronDown size={19} /></summary><p>{answer}</p></details>)}</div>
    </section>
  </>;
}
