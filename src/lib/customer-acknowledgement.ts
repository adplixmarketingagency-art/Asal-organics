import "server-only";
import type { CheckoutDetails } from "./checkout.ts";

export type CustomerEmailConfig = {
  key: string; from: string; fromName: string; replyTo?: string; templateId: number;
};
export type CustomerAcknowledgementParams = {
  receipt: string; createdAt: string; currency: "INR"; orderDate: string;
  customer: CheckoutDetails;
  items: { name: string; size: string; quantity: number; lineTotal: string }[];
  itemsSubtotal: string; showOilGst: boolean; oilGstLabel: string; oilGst: string;
  deliveryLabel?: "Delivery"; deliveryTotal: string; orderTotal: string;
};
export type CustomerDelivery = {
  provider: "brevo"; from: string; fromName: string; replyTo?: string;
  to: string[]; templateId: number; params: CustomerAcknowledgementParams;
};
/** Persist this UUID and delivery unchanged before the first transmission.
 * The parent owns the firstAttemptAt + 25-minute cutoff, including its fetch guard.
 */
export type CustomerAcknowledgementJob = { id: string; delivery: CustomerDelivery };
export type CustomerAcknowledgementResult = { error: string | null; providerMessageId?: string };

type RecordValue = Record<string, unknown>;
const record = (value: unknown): value is RecordValue => Boolean(value && typeof value === "object" && !Array.isArray(value));
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@<>,;"\\]+@[^\s@<>,;"\\]+\.[^\s@<>,;"\\]+$/;
const wholeRupeeFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

function invalid(): never { throw new Error("Invalid saved customer acknowledgement."); }
function text(value: unknown, maximum: number, minimum = 1): string {
  if (typeof value !== "string" || value.length < minimum || value.length > maximum ||
    value.trim() !== value || /[\u0000-\u001f\u007f]/.test(value)) invalid();
  return value;
}
function email(value: unknown): string {
  const result = text(value, 254);
  if (!emailPattern.test(result)) invalid();
  return result;
}
function integer(value: unknown, minimum = 0): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) invalid();
  return value;
}
function sum(...values: number[]) { return integer(values.reduce((total, value) => total + value, 0)); }
// 5/100 = 1/20 (v1 added tax); 5/105 = 1/21 (v2/v3 included tax).
// Round each saved LINE, not each unit or the subtotal. BigInt avoids overflow
// and floating-point rounding errors even for safe-integer saved amounts.
function lineGst(amount: number, included: boolean): number {
  return Number((BigInt(integer(amount)) + BigInt(10)) / BigInt(included ? 21 : 20));
}
function linesGst(amounts: number[], included: boolean): number {
  return sum(...amounts.map((amount) => lineGst(amount, included)));
}
function oilGstBounds(amounts: number[], oilSubtotal: number, tax: number, included: boolean) {
  if (oilSubtotal === 0) { if (tax !== 0) invalid(); return; }
  if (oilSubtotal === sum(...amounts)) {
    if (tax !== linesGst(amounts, included)) invalid();
    return;
  }
  // No frozen oil membership exists in v3, or in some legacy imports. Check
  // necessary bounds without reclassifying saved products using today's catalogue.
  const possible = amounts.filter((amount) => amount <= oilSubtotal);
  const count = Math.min(possible.length, amounts.length - 1);
  if (count < 1 || oilSubtotal > sum(...possible) || tax > linesGst(possible, included)) invalid();
  const delta = BigInt(tax) * BigInt(included ? 21 : 20) - BigInt(oilSubtotal);
  // Per-line residuals: [-9,10] for /20; [-10,10] for /21.
  if (delta < -BigInt(included ? 10 : 9) * BigInt(count) || delta > BigInt(10) * BigInt(count)) invalid();
}
function money(paise: number) {
  const amount = BigInt(integer(paise));
  const hundred = BigInt(100);
  const fraction = amount % hundred;
  return `₹${wholeRupeeFormatter.format(amount / hundred)}${fraction ? `.${String(fraction).padStart(2, "0")}` : ""}`;
}
function paise(value: unknown): number {
  const formatted = text(value, 40);
  if (!/^₹[\d,]+(?:\.\d{2})?$/.test(formatted)) invalid();
  const [whole, fraction = "00"] = formatted.slice(1).replaceAll(",", "").split(".");
  const amount = integer(Number(BigInt(whole) * BigInt(100) + BigInt(fraction)));
  if (money(amount) !== formatted) invalid();
  return amount;
}
function decoded(value: unknown): unknown {
  if (typeof value !== "string") return value;
  if (value.length > 100_000) invalid();
  try { return JSON.parse(value) as unknown; } catch { return invalid(); }
}
function savedDate(value: unknown): string {
  if (value instanceof Date && !Number.isFinite(value.getTime())) invalid();
  const timestamp = value instanceof Date ? value.toISOString() : text(value, 40);
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/.exec(timestamp);
  if (!match) invalid();
  const [, year, month, day, hour, minute, second] = match.map(String);
  const days = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  if (Number(year) < 1970 || Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > days ||
    Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59 || !Number.isFinite(Date.parse(timestamp))) invalid();
  return timestamp;
}
function orderDate(timestamp: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
  }).format(new Date(timestamp));
}
function customerDetails(value: unknown): CheckoutDetails {
  if (!record(value)) invalid();
  const customer: CheckoutDetails = {
    fullName: text(value.fullName, 100, 2), email: email(value.email), phone: text(value.phone, 10),
    address: text(value.address, 200, 5), apartment: text(value.apartment, 100, 0), city: text(value.city, 100, 2),
    state: text(value.state, 100, 2), pincode: text(value.pincode, 6), country: text(value.country, 2),
  };
  if (!/^[6-9]\d{9}$/.test(customer.phone) || !/^[1-9]\d{5}$/.test(customer.pincode) || customer.country !== "IN") invalid();
  return customer;
}
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
function sender(value: unknown): Pick<CustomerDelivery, "from" | "fromName" | "replyTo" | "templateId"> {
  if (!record(value)) invalid();
  return {
    from: email(value.from), fromName: text(value.fromName, 100), templateId: integer(value.templateId, 1),
    ...(value.replyTo === undefined ? {} : { replyTo: email(value.replyTo) }),
  };
}

/** Readiness only; the parent separately controls feature activation and scheduling. */
export function customerEmailConfig(env: Record<string, string | undefined> = process.env): CustomerEmailConfig | null {
  try {
    const template = env.BREVO_ORDER_TEMPLATE_ID?.trim() ?? "";
    if (!/^[1-9]\d*$/.test(template)) return null;
    const key = text(env.BREVO_API_KEY?.trim(), 512);
    const replyTo = env.BREVO_REPLY_TO_EMAIL?.trim();
    return { key, ...sender({
      from: env.BREVO_FROM_EMAIL?.trim(), fromName: env.BREVO_FROM_NAME?.trim(), templateId: Number(template),
      ...(replyTo ? { replyTo } : {}),
    }) };
  } catch { return null; }
}

/** Uses saved values only. Invalid/unpaid/custom orders throw a non-PII error. */
export function buildCustomerAcknowledgement(order: unknown, config: CustomerEmailConfig): CustomerDelivery {
  if (!record(order) || order.status !== "paid" || order.orderKind !== "standard" ||
    typeof order.id !== "string" || !uuid.test(order.id) || order.currency !== "INR") invalid();
  const receipt = text(order.receipt, 40);
  if (!/^[a-zA-Z0-9_-]+$/.test(receipt)) invalid();
  const amount = integer(order.amountPaise, 1);
  const createdAt = savedDate(order.createdAt);
  const customer = customerDetails(decoded(order.customer));
  const lines = decoded(order.items);
  if (!Array.isArray(lines) || !lines.length || lines.length > 200) invalid();
  let subtotal = 0;
  const lineAmounts: number[] = [];
  const lineProductIds: (string | null)[] = [];
  const items = lines.map((line: unknown) => {
    if (!record(line)) invalid();
    const quantity = integer(line.quantity, 1);
    const lineAmount = integer(integer(line.unitPricePaise, 1) * quantity, 1);
    // If a historical line also saved its total, it must agree with its units.
    if (line.lineTotalPaise !== undefined && integer(line.lineTotalPaise) !== lineAmount) invalid();
    subtotal = sum(subtotal, lineAmount);
    lineAmounts.push(lineAmount);
    lineProductIds.push(typeof line.productId === "string" && line.productId ? line.productId : null);
    return { name: text(line.name, 200), size: line.size === undefined ? "" : text(line.size, 100, 0), quantity, lineTotal: money(lineAmount) };
  });
  const pricing = decoded(order.pricing);
  let delivery = 0;
  let tax = 0;
  let showTax = false;
  let taxLabel = "";
  if (pricing === null) {
    // A remainder could be delivery OR historical added tax. Do not guess.
    if (subtotal !== amount) invalid();
  } else {
    if (!record(pricing) || ![1, 2, 3].includes(integer(pricing.version, 1)) ||
      integer(pricing.subtotalPaise) !== subtotal || integer(pricing.totalPaise) !== amount) invalid();
    delivery = integer(pricing.deliveryPaise);
    const oilSubtotal = integer(pricing.oilSubtotalPaise);
    const oilTax = integer(pricing.oilGstPaise);
    if (oilSubtotal > subtotal || oilTax > oilSubtotal || (oilSubtotal === 0 && oilTax !== 0) || pricing.oilGstPercent !== 5) invalid();
    if (pricing.deliveryGstIncludedPaise !== null && pricing.deliveryGstIncludedPaise !== undefined &&
      integer(pricing.deliveryGstIncludedPaise) !== lineGst(delivery, true)) invalid();
    if (!Array.isArray(pricing.pendingTaxProductIds) || pricing.pendingTaxProductIds.some((id: unknown) => typeof id !== "string" || !id)) invalid();
    if (pricing.version === 3) {
      tax = integer(pricing.gstPaise);
      if (pricing.priceIncludesGst !== true || pricing.gstPercent !== 5 || pricing.taxStatus !== "all_products_5_percent_included" ||
        pricing.pendingTaxProductIds.length || tax !== linesGst(lineAmounts, true) ||
        sum(integer(pricing.productAmountPaise), tax) !== subtotal || oilTax > tax ||
        sum(subtotal, delivery) !== amount) invalid();
      oilGstBounds(lineAmounts, oilSubtotal, oilTax, true);
      showTax = true;
      taxLabel = "GST (5%, included)";
    } else {
      if (!["oil_rates_verified", "partially_configured"].includes(String(pricing.taxStatus))) invalid();
      const included = pricing.version === 2;
      if (included ? pricing.priceIncludesGst !== true : pricing.priceIncludesGst !== undefined && pricing.priceIncludesGst !== false) invalid();
      if (sum(subtotal, delivery, included ? 0 : oilTax) !== amount) invalid();
      oilGstBounds(lineAmounts, oilSubtotal, oilTax, included);
      // v1/v2 pending IDs freeze the non-oil classification. Use that snapshot
      // when all saved line identities exist, never a current product-ID map.
      const ids = lineProductIds.filter((id): id is string => id !== null);
      if (ids.length === lineAmounts.length) {
        const pending = new Set<string>(pricing.pendingTaxProductIds);
        if ([...pending].some((id) => !ids.includes(id)) ||
          pricing.taxStatus !== (pending.size ? "partially_configured" : "oil_rates_verified")) invalid();
        const oils = lineAmounts.filter((_, index) => !pending.has(ids[index]));
        if (oilSubtotal !== sum(...oils) || oilTax !== linesGst(oils, included)) invalid();
      }
      tax = oilTax;
      showTax = oilSubtotal > 0;
      taxLabel = showTax ? included ? "Oil GST (5%, included)" : "Oil GST (5%)" : "";
    }
  }
  const params: CustomerAcknowledgementParams = {
    receipt, createdAt, currency: "INR", orderDate: orderDate(createdAt), customer, items,
    itemsSubtotal: money(subtotal), showOilGst: showTax, oilGstLabel: taxLabel, oilGst: money(tax),
    deliveryLabel: "Delivery", deliveryTotal: money(delivery), orderTotal: money(amount),
  };
  return freeze({ provider: "brevo", ...sender(config), to: [customer.email], params });
}

function validatedDelivery(value: unknown): CustomerDelivery {
  if (!record(value) || value.provider !== "brevo" || !Array.isArray(value.to) || value.to.length !== 1 || !record(value.params)) invalid();
  const p = value.params;
  const customer = customerDetails(p.customer);
  if (email(value.to[0]) !== customer.email || p.currency !== "INR" || p.isSample !== undefined && p.isSample !== false) invalid();
  const createdAt = savedDate(p.createdAt);
  if (p.orderDate !== orderDate(createdAt) || typeof p.showOilGst !== "boolean") invalid();
  const receipt = text(p.receipt, 40);
  if (!/^[a-zA-Z0-9_-]+$/.test(receipt) || !Array.isArray(p.items) || !p.items.length || p.items.length > 200) invalid();
  let subtotal = 0;
  const lineAmounts: number[] = [];
  const items = p.items.map((item: unknown) => {
    if (!record(item)) invalid();
    const lineAmount = paise(item.lineTotal);
    const quantity = integer(item.quantity, 1);
    if (lineAmount < 1 || lineAmount % quantity !== 0) invalid();
    subtotal = sum(subtotal, lineAmount);
    lineAmounts.push(lineAmount);
    return { name: text(item.name, 200), size: text(item.size, 100, 0), quantity, lineTotal: money(lineAmount) };
  });
  const tax = paise(p.oilGst);
  const taxLabel = text(p.oilGstLabel, 40, 0);
  if (p.showOilGst ? !["GST (5%, included)", "Oil GST (5%, included)", "Oil GST (5%)"].includes(taxLabel) : tax !== 0 || taxLabel !== "") invalid();
  if (p.showOilGst) {
    const expected = linesGst(lineAmounts, taxLabel !== "Oil GST (5%)");
    if (taxLabel === "GST (5%, included)" ? tax !== expected : tax > expected || lineAmounts.length === 1 && tax !== expected) invalid();
    // Legacy frozen deliveries omit oil membership/subtotal. Their oil GST
    // cannot exceed rounding every line at the historical rate; exact mixed
    // oil-subset attribution remains a saved-order/builder responsibility.
  }
  if (paise(p.itemsSubtotal) !== subtotal || tax > subtotal ||
    sum(subtotal, paise(p.deliveryTotal), p.showOilGst && taxLabel === "Oil GST (5%)" ? tax : 0) !== paise(p.orderTotal)) invalid();
  if (p.deliveryLabel !== undefined && p.deliveryLabel !== "Delivery") invalid();
  return freeze({ provider: "brevo", ...sender(value), to: [customer.email], params: {
    receipt, createdAt, currency: "INR", orderDate: orderDate(createdAt), customer, items,
    itemsSubtotal: money(subtotal), showOilGst: p.showOilGst, oilGstLabel: taxLabel, oilGst: money(tax),
    ...(p.deliveryLabel === undefined ? {} : { deliveryLabel: "Delivery" as const }),
    deliveryTotal: money(paise(p.deliveryTotal)), orderTotal: money(paise(p.orderTotal)),
  } });
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (record(value)) return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]));
  return value;
}

/** Caller MUST reuse the persisted UUID/delivery pair, never a rebuilt snapshot.
 * Canonical JSON is stable across JSONB key reordering. A validated duplicate
 * means Brevo already accepted this immutable request; it is not inbox proof.
 */
export async function sendCustomerAcknowledgement(job: CustomerAcknowledgementJob, key: string, fetcher: typeof fetch = fetch): Promise<CustomerAcknowledgementResult> {
  let body: string;
  try {
    if (!record(job) || typeof job.id !== "string" || !uuid.test(job.id)) invalid();
    text(key, 512);
    const delivery = validatedDelivery(job.delivery);
    body = JSON.stringify(sorted({
      sender: { email: delivery.from, name: delivery.fromName },
      ...(delivery.replyTo ? { replyTo: { email: delivery.replyTo } } : {}),
      to: [{ email: delivery.to[0], name: delivery.params.customer.fullName }],
      templateId: delivery.templateId, params: delivery.params, headers: { idempotencyKey: job.id },
    }));
  } catch { return { error: "Invalid customer acknowledgement. Nothing was sent." }; }
  try {
    const response = await fetcher("https://api.brevo.com/v3/smtp/email", {
      method: "POST", headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
      body, signal: AbortSignal.timeout(10_000),
    });
    let payload: unknown;
    try { payload = await response.json() as unknown; } catch { payload = null; }
    // Never persist/return provider messages, request data, or raw payloads.
    if (!response.ok) {
      if ([400, 409].includes(response.status) && record(payload) && payload.code === "duplicate_parameter") return { error: null };
      return { error: `Brevo returned HTTP ${response.status}. Delivery was not confirmed.` };
    }
    const id = record(payload) ? payload.messageId : null;
    if (typeof id !== "string" || id.length > 512 || !/^(?:<[A-Za-z0-9._@:+/-]+>|[A-Za-z0-9._@:+/-]+)$/.test(id)) {
      return { error: "Brevo returned an unconfirmed response." };
    }
    return { error: null, providerMessageId: id };
  } catch { return { error: "Customer email delivery could not be confirmed. Reconcile before an unsafe retry." }; }
}
