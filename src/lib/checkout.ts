import { getProductVariant, productVariants } from "../content/products.ts";
import { getCartSummary, isRecord, MAX_ITEM_QUANTITY, type CartItem } from "./cart.ts";
import { getCheckoutPricing, type CheckoutPricing } from "./checkout-pricing.ts";
import { readOrderConsent, type OrderConsent } from "./privacy-consent.ts";

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
  "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa",
  "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka",
  "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim",
  "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;

export type CheckoutDetails = {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  apartment: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
};
export type CheckoutErrors = Partial<Record<keyof CheckoutDetails, string>>;
export type ConsentedCustomer = CheckoutDetails & { privacyConsent: OrderConsent };
export const EMPTY_CHECKOUT_DETAILS: CheckoutDetails = {
  fullName: "", email: "", phone: "", address: "", apartment: "", city: "", state: "", pincode: "", country: "IN",
};

export function validateCheckoutDetails(value: unknown): { details: CheckoutDetails; errors: CheckoutErrors } {
  const input = isRecord(value) ? value : {};
  const details = Object.fromEntries(Object.keys(EMPTY_CHECKOUT_DETAILS).map((key) => [
    key, typeof input[key] === "string" ? input[key].trim() : "",
  ])) as CheckoutDetails;
  const errors: CheckoutErrors = {};
  // Saved customer details must also be valid receipt parameters. Reject
  // unsupported characters before taking payment, rather than quarantining
  // the acknowledgement only after a successful charge.
  const hasControlCharacters = (text: string) => /[\u0000-\u001f\u007f]/.test(text);
  if (details.fullName.length < 2 || details.fullName.length > 100 || hasControlCharacters(details.fullName)) errors.fullName = "Enter your full name (2–100 characters).";
  if (details.email.length > 254 || hasControlCharacters(details.email) || !/^[^\s@<>,;"\\]+@[^\s@<>,;"\\]+\.[^\s@<>,;"\\]+$/.test(details.email)) errors.email = "Enter a valid email address.";
  const phone = details.phone.replace(/[\s()-]/g, "").replace(/^(?:\+91|0091)/, "");
  if (!/^[6-9]\d{9}$/.test(phone)) errors.phone = "Enter a valid 10-digit Indian mobile number.";
  else details.phone = phone;
  if (details.address.length < 5 || details.address.length > 200 || hasControlCharacters(details.address)) errors.address = "Enter your house number and street (5–200 characters).";
  if (details.apartment.length > 100 || hasControlCharacters(details.apartment)) errors.apartment = "Keep the apartment or landmark under 100 characters.";
  if (details.city.length < 2 || details.city.length > 100 || hasControlCharacters(details.city)) errors.city = "Enter your city (2–100 characters).";
  if (!(INDIAN_STATES as readonly string[]).includes(details.state)) errors.state = "Choose a state or union territory.";
  if (!/^[1-9]\d{5}$/.test(details.pincode)) errors.pincode = "Enter a valid 6-digit Indian PIN code.";
  if (details.country !== "IN") errors.country = "Only Indian addresses are supported at this stage.";
  return { details, errors };
}

export type CheckoutReview = {
  status: "review_ready";
  currency: "INR";
  customer: ConsentedCustomer;
  summary: ReturnType<typeof getCartSummary>;
  pricing: CheckoutPricing;
  payment: { provider: "razorpay"; enabled: false };
};

type ReviewResult =
  | { ok: true; review: CheckoutReview }
  | { ok: false; error: string; fieldErrors?: CheckoutErrors };

/** A review is NOT an order. Recompute prices here, never trust client totals. */
export function prepareCheckoutReview(value: unknown): ReviewResult {
  if (!isRecord(value) || !Array.isArray(value.items) || !value.items.length) {
    return { ok: false, error: "Your bag is empty. Add a product before checking out." };
  }
  if (value.items.length > productVariants.length) return { ok: false, error: "Your bag contains too many product lines." };
  const seen = new Set<string>();
  const items: CartItem[] = [];
  for (const item of value.items) {
    if (!isRecord(item) || typeof item.productId !== "string" ||
      typeof item.quantity !== "number" || !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 || item.quantity > MAX_ITEM_QUANTITY) {
      return { ok: false, error: "Your bag has an invalid product or quantity. Please update your bag and try again." };
    }
    const variant = getProductVariant(item.productId, item.variantId);
    if (!variant || seen.has(variant.id)) {
      return { ok: false, error: "Your bag has an invalid or duplicate pack. Please update your bag and try again." };
    }
    seen.add(variant.id);
    items.push({ productId: item.productId, variantId: variant.id, quantity: item.quantity });
  }
  const { details, errors } = validateCheckoutDetails(value.customer);
  if (Object.keys(errors).length) return { ok: false, error: "Please check your delivery details.", fieldErrors: errors };
  const consent = readOrderConsent(value.consent);
  if (!consent) return { ok: false, error: "Please read and accept the current privacy policy before continuing." };
  const summary = getCartSummary(items);
  return {
    ok: true,
    review: {
      status: "review_ready", currency: "INR", customer: { ...details, privacyConsent: consent }, summary,
      pricing: getCheckoutPricing(summary), payment: { provider: "razorpay", enabled: false },
    },
  };
}
