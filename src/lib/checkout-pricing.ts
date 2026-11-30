import type { Product } from "../content/products.ts";
import type { CartSummary } from "./cart.ts";

export const OIL_GST_PERCENT = 5;
export const PRODUCT_GST_PERCENT = 5;
/** Final customer charge once per order; applicable delivery GST is included. */
export const DELIVERY_CHARGE_PAISE = 4900;
const oilHsn: Record<string, string> = {
  groundnut: "1508", sesame: "1515", coconut: "1513",
  "wood-groundnut": "1508", "wood-sesame": "1515", "wood-coconut": "1513",
};
export const productTaxNote = "Listed price includes 5% GST.";
/** @deprecated Kept for older consumers; the notice now applies to every product. */
export const oilTaxNote = productTaxNote;
export const deliveryNote = "₹49 delivery per order, including applicable delivery GST.";

export function isEdibleOil(product: Pick<Product, "id">) {
  return Object.hasOwn(oilHsn, product.id);
}

type PricingAmounts = {
  /** Gross catalogue product amount, including any GST already in listed prices. */
  subtotalPaise: number;
  oilSubtotalPaise: number;
  oilGstPercent: typeof OIL_GST_PERCENT;
  oilGstPaise: number;
  deliveryPaise: number;
  deliveryGstIncludedPaise: number | null;
  totalPaise: number;
};

/** Historical snapshots retain their original oil-only tax treatment. */
type LegacyCheckoutPricing = PricingAmounts & {
  version: 1 | 2;
  priceIncludesGst?: boolean;
  taxStatus: "oil_rates_verified" | "partially_configured";
  pendingTaxProductIds: string[];
};

export type CatalogueCheckoutPricing = PricingAmounts & {
  version: 3;
  priceIncludesGst: true;
  productAmountPaise: number;
  gstPercent: typeof PRODUCT_GST_PERCENT;
  gstPaise: number;
  /** Owner-configured pricing, not independent legal classification verification. */
  taxStatus: "all_products_5_percent_included";
  pendingTaxProductIds: string[];
};

export type CheckoutPricing = LegacyCheckoutPricing | CatalogueCheckoutPricing;

/** Extract included GST for records; never add it to the owner's listed prices again. */
export function getCheckoutPricing(summary: CartSummary): CatalogueCheckoutPricing {
  const oils = summary.lines.filter(({ product }) => isEdibleOil(product));
  const oilSubtotalPaise = oils.reduce((sum, line) => sum + line.lineTotalPaise, 0);
  const oilGstPaise = oils.reduce((sum, line) => sum + Math.round(line.lineTotalPaise * OIL_GST_PERCENT / (100 + OIL_GST_PERCENT)), 0);
  const gstPaise = summary.lines.reduce((sum, line) =>
    sum + Math.round(line.lineTotalPaise * PRODUCT_GST_PERCENT / (100 + PRODUCT_GST_PERCENT)), 0);
  const productAmountPaise = summary.subtotalPaise - gstPaise;
  const deliveryPaise = summary.lines.length ? DELIVERY_CHARGE_PAISE : 0;
  return {
    version: 3, priceIncludesGst: true, subtotalPaise: summary.subtotalPaise, oilSubtotalPaise,
    oilGstPercent: OIL_GST_PERCENT, oilGstPaise, deliveryPaise,
    productAmountPaise, gstPercent: PRODUCT_GST_PERCENT, gstPaise,
    // Owner-configured included-GST allocation for the final ₹49 delivery charge.
    // Do not add another tax on top; legal classification still needs approval.
    // This is separate from the product GST line shown at checkout.
    deliveryGstIncludedPaise: Math.round(deliveryPaise * PRODUCT_GST_PERCENT / (100 + PRODUCT_GST_PERCENT)),
    totalPaise: summary.subtotalPaise + deliveryPaise,
    taxStatus: "all_products_5_percent_included", pendingTaxProductIds: [],
  };
}

/** Unlike catalogue pack prices, checkout amounts can contain fractional rupees. */
export function formatMoneyPaise(amountPaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR",
    minimumFractionDigits: amountPaise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amountPaise / 100);
}
