import assert from "node:assert/strict";
import test from "node:test";
import { validateCheckoutDetails } from "../src/lib/checkout.ts";
import {
  buildCustomerAcknowledgement,
  customerEmailConfig,
  sendCustomerAcknowledgement,
} from "../src/lib/customer-acknowledgement.ts";

// Source-only fixtures: no storage, current catalogue, credentials or live provider.
const jobId = "22222222-2222-4222-8222-222222222222";
const configuration = () => ({
  key: "synthetic-test-key", from: "orders@example.com", fromName: "Example Shop",
  replyTo: "help@example.com", templateId: 17,
});
const environment = () => ({
  BREVO_API_KEY: "synthetic-test-key", BREVO_FROM_EMAIL: "orders@example.com",
  BREVO_FROM_NAME: "Example Shop", BREVO_REPLY_TO_EMAIL: "help@example.com",
  BREVO_ORDER_TEMPLATE_ID: "17",
});
function savedOrder(version = 3) {
  const order = {
    id: "11111111-1111-4111-8111-111111111111", receipt: "asal_saved_001",
    status: "paid", orderKind: "standard", currency: "INR", amountPaise: 112146,
    createdAt: "2026-11-29T20:45:00.000Z",
    customer: {
      fullName: "Example Customer", email: "customer@example.com", phone: "9876543210",
      address: "12 Example Street", apartment: "Flat 2", city: "Chennai",
      state: "Tamil Nadu", pincode: "600001", country: "IN",
    },
    items: [
      { productId: "retired-oil", variantId: "old-pack", name: "Saved Oil", size: "Old 1 L pack", quantity: 2, unitPricePaise: 42000 },
      { productId: "retired-food", name: "Saved Food", size: "Old food pack", quantity: 2, unitPricePaise: 12345 },
    ],
    pricing: {
      version, priceIncludesGst: true, subtotalPaise: 108690, oilSubtotalPaise: 84000,
      oilGstPercent: 5, oilGstPaise: 4000, deliveryPaise: 3456,
      deliveryGstIncludedPaise: 165, totalPaise: 112146,
      productAmountPaise: 103514, gstPercent: 5, gstPaise: 5176,
      taxStatus: "all_products_5_percent_included", pendingTaxProductIds: [],
    },
  };
  if (version === null) {
    order.pricing = null;
    order.amountPaise = 108690;
  } else if (version !== 3) {
    delete order.pricing.productAmountPaise;
    delete order.pricing.gstPercent;
    delete order.pricing.gstPaise;
    order.pricing.taxStatus = "partially_configured";
    order.pricing.pendingTaxProductIds = ["retired-food"];
    if (version === 1) {
      delete order.pricing.priceIncludesGst;
      order.pricing.oilGstPaise = 4200;
      order.pricing.totalPaise = order.amountPaise = 116346;
    }
  }
  return order;
}
function roundingOrder(version) {
  const order = savedOrder(version);
  const unit = version === 1 ? 10 : 11;
  order.items = [
    { productId: "historical-a", name: "Saved pack A", quantity: 3, unitPricePaise: unit },
    { productId: "historical-b", name: "Saved pack B", quantity: 1, unitPricePaise: unit },
  ];
  Object.assign(order.pricing, {
    subtotalPaise: unit * 4, oilSubtotalPaise: unit * 4, oilGstPaise: 3,
    deliveryPaise: 0, deliveryGstIncludedPaise: 0, pendingTaxProductIds: [],
    totalPaise: unit * 4 + (version === 1 ? 3 : 0),
    taxStatus: version === 3 ? "all_products_5_percent_included" : "oil_rates_verified",
  });
  if (version === 3) Object.assign(order.pricing, { gstPaise: 3, productAmountPaise: 41 });
  order.amountPaise = order.pricing.totalPaise;
  return order;
}
const delivery = () => buildCustomerAcknowledgement(savedOrder(), configuration());
const job = () => ({ id: jobId, delivery: delivery() });
const copy = (value) => JSON.parse(JSON.stringify(value));
const rejectedOrder = (mutate) => {
  const order = savedOrder();
  mutate(order);
  assert.throws(() => buildCustomerAcknowledgement(order, configuration()), /^Error: Invalid saved customer acknowledgement\.$/);
};
const response = (status, payload) => new Response(JSON.stringify(payload), {
  status, headers: { "content-type": "application/json" },
});
const accepted = () => response(201, { messageId: "<synthetic.123@example.com>" });

test("accepted normalized checkout details can be used in a customer acknowledgement", () => {
  const order = savedOrder();
  const result = validateCheckoutDetails({
    ...order.customer, fullName: "  தமிழ்செல்வி O'Rao  ", email: "customer+orders@example.com",
    phone: "+91 98765 43210", address: "12, Example Street & Road", apartment: "Flat 2 / First Floor",
  });
  assert.deepEqual(result.errors, {});
  order.customer = result.details;
  const message = buildCustomerAcknowledgement(order, configuration());
  assert.deepEqual(message.params.customer, result.details);
  assert.deepEqual(message.to, [result.details.email]);
});

test("configuration validates readiness without activating delivery", () => {
  assert.deepEqual(customerEmailConfig(environment()), configuration());
  const env = environment();
  for (const key of Object.keys(env)) env[key] = ` ${env[key]} `;
  assert.deepEqual(customerEmailConfig(env), configuration());
  delete env.BREVO_REPLY_TO_EMAIL;
  const expected = configuration();
  delete expected.replyTo;
  assert.deepEqual(customerEmailConfig(env), expected);
  assert.equal(customerEmailConfig({}), null);
  for (const name of ["BREVO_API_KEY", "BREVO_FROM_EMAIL", "BREVO_FROM_NAME", "BREVO_ORDER_TEMPLATE_ID"]) {
    assert.equal(customerEmailConfig({ ...environment(), [name]: "" }), null, name);
  }
  for (const templateId of ["0", "-1", "1.5", "17x", "1e2", "01", "9007199254740992"]) {
    assert.equal(customerEmailConfig({ ...environment(), BREVO_ORDER_TEMPLATE_ID: templateId }), null);
  }
  for (const [name, value] of [
    ["BREVO_FROM_EMAIL", "Name <sender@example.com>"], ["BREVO_FROM_EMAIL", "a@example.com,b@example.com"],
    ["BREVO_REPLY_TO_EMAIL", "invalid"], ["BREVO_API_KEY", "key\r\nInjected: value"],
    ["BREVO_FROM_NAME", "Shop\nInjected: value"],
  ]) assert.equal(customerEmailConfig({ ...environment(), [name]: value }), null);
});

test("v3 uses all-product included GST and saved amounts, names, packs and customer details", () => {
  const order = savedOrder();
  const result = buildCustomerAcknowledgement(order, configuration());
  assert.deepEqual(Object.keys(result).sort(), ["from", "fromName", "params", "provider", "replyTo", "templateId", "to"].sort());
  assert.equal(result.provider, "brevo");
  assert.equal(result.templateId, 17);
  assert.deepEqual(result.to, [order.customer.email]);
  assert.deepEqual(result.params.customer, order.customer);
  assert.deepEqual(result.params.items, [
    { name: "Saved Oil", size: "Old 1 L pack", quantity: 2, lineTotal: "₹840" },
    { name: "Saved Food", size: "Old food pack", quantity: 2, lineTotal: "₹246.90" },
  ]);
  assert.equal(result.params.itemsSubtotal, "₹1,086.90");
  assert.equal(result.params.showOilGst, true);
  assert.equal(result.params.oilGstLabel, "GST (5%, included)");
  assert.equal(result.params.oilGst, "₹51.76");
  assert.equal(result.params.deliveryLabel, "Delivery");
  assert.equal(result.params.deliveryTotal, "₹34.56");
  assert.equal(result.params.orderTotal, "₹1,121.46");
  assert.equal(result.params.createdAt, order.createdAt);
  assert.equal(result.params.currency, order.currency);
  assert.match(result.params.orderDate, /30 November 2026.*2:15\s*am/);
  assert.doesNotMatch(result.params.orderDate, /IST/);
  assert.equal(result.params.isSample, undefined);
  assert.equal(result.key, undefined);
});

test("v3 shows included product GST even without any saved oil subtotal", () => {
  const order = savedOrder();
  order.pricing.oilSubtotalPaise = order.pricing.oilGstPaise = 0;
  const { params } = buildCustomerAcknowledgement(order, configuration());
  assert.equal(params.showOilGst, true);
  assert.equal(params.oilGst, "₹51.76");
  assert.equal(params.oilGstLabel, "GST (5%, included)");
});

test("historical v1 adds its saved oil tax while v2 includes it, preserving old delivery", async () => {
  for (const version of [1, 2]) {
    const order = savedOrder(version);
    const result = buildCustomerAcknowledgement(order, configuration());
    assert.equal(result.params.itemsSubtotal, "₹1,086.90");
    assert.equal(result.params.deliveryTotal, "₹34.56");
    assert.equal(result.params.showOilGst, true);
    assert.equal(result.params.oilGst, version === 1 ? "₹42" : "₹40");
    assert.equal(result.params.oilGstLabel, version === 1 ? "Oil GST (5%)" : "Oil GST (5%, included)");
    assert.equal(result.params.orderTotal, version === 1 ? "₹1,163.46" : "₹1,121.46");
    assert.equal((await sendCustomerAcknowledgement({ id: jobId, delivery: result }, configuration().key, async () => accepted())).error, null);
  }
});

test("historical orders without oils hide the tax row", () => {
  for (const version of [1, 2]) {
    const order = savedOrder(version);
    order.pricing.oilSubtotalPaise = order.pricing.oilGstPaise = 0;
    order.pricing.pendingTaxProductIds = order.items.map((line) => line.productId);
    order.pricing.totalPaise = order.amountPaise = 112146;
    const { params } = buildCustomerAcknowledgement(order, configuration());
    assert.equal(params.showOilGst, false);
    assert.equal(params.oilGst, "₹0");
    assert.equal(params.oilGstLabel, "");
  }
});

test("NULL pricing requires exact saved-line reconciliation and does not invent delivery or tax", async () => {
  const order = savedOrder(null);
  const result = buildCustomerAcknowledgement(order, configuration());
  assert.equal(result.params.orderTotal, "₹1,086.90");
  assert.equal(result.params.deliveryTotal, "₹0");
  assert.equal(result.params.showOilGst, false);
  assert.equal(result.params.oilGst, "₹0");
  assert.equal(result.params.oilGstLabel, "");
  assert.equal((await sendCustomerAcknowledgement({ id: jobId, delivery: result }, configuration().key, async () => accepted())).error, null);
  for (const remainder of [1, 4900, -1]) {
    assert.throws(() => buildCustomerAcknowledgement({ ...order, amountPaise: order.amountPaise + remainder }, configuration()));
  }
});

test("D1 JSON and PG parsed snapshots agree; saved timestamps and optional address/size survive", () => {
  const order = savedOrder();
  order.customer.apartment = "";
  delete order.items[0].size;
  order.items[0].lineTotalPaise = 84000;
  const expected = buildCustomerAcknowledgement(order, configuration());
  const encoded = { ...order };
  for (const field of ["customer", "items", "pricing"]) encoded[field] = JSON.stringify(order[field]);
  assert.deepEqual(buildCustomerAcknowledgement(encoded, configuration()), expected);
  assert.equal(expected.params.customer.apartment, "");
  assert.equal(expected.params.items[0].size, "");
  const offset = { ...order, createdAt: "2026-11-30T02:15:00+05:30" };
  assert.equal(buildCustomerAcknowledgement(offset, configuration()).params.createdAt, offset.createdAt);
  assert.equal(buildCustomerAcknowledgement(offset, configuration()).params.orderDate, expected.params.orderDate);
  assert.equal(buildCustomerAcknowledgement({ ...order, createdAt: new Date(order.createdAt) }, configuration()).params.createdAt, order.createdAt);
  const legacy = savedOrder(null);
  assert.equal(buildCustomerAcknowledgement({ ...legacy, pricing: "null" }, configuration()).params.orderTotal, "₹1,086.90");
});

test("builder returns a detached deeply frozen snapshot and leaves template escaping to Brevo", () => {
  const order = savedOrder();
  const config = configuration();
  order.customer.fullName = "Example <b>Customer</b> & Family";
  order.items[0].name = "Saved <Oil> & More";
  const result = buildCustomerAcknowledgement(order, config);
  for (const value of [result, result.to, result.params, result.params.customer, result.params.items, result.params.items[0]]) {
    assert.ok(Object.isFrozen(value));
  }
  order.customer.address = "Changed source address";
  order.items[0].name = "Changed source name";
  config.from = "changed@example.com";
  assert.equal(result.params.customer.address, "12 Example Street");
  assert.equal(result.params.customer.fullName, "Example <b>Customer</b> & Family");
  assert.equal(result.params.items[0].name, "Saved <Oil> & More");
  assert.equal(result.from, "orders@example.com");
  assert.throws(() => { result.params.customer.city = "Changed"; }, TypeError);
  assert.throws(() => { result.to.push("extra@example.com"); }, TypeError);
});

test("malformed or non-paid saved records fail with a generic error", () => {
  for (const value of [null, [], {}, "order"]) {
    assert.throws(() => buildCustomerAcknowledgement(value, configuration()));
  }
  const mutations = [
    (o) => { o.status = "pending"; }, (o) => { o.orderKind = "custom"; },
    (o) => { delete o.orderKind; }, (o) => { o.id = "not-a-uuid"; },
    (o) => { o.currency = "USD"; }, (o) => { o.receipt = "<unsafe>"; },
    (o) => { o.receipt = "r".repeat(41); }, (o) => { o.amountPaise = 0; },
    (o) => { o.amountPaise = "112146"; }, (o) => { o.amountPaise = 112146.5; },
    (o) => { o.createdAt = "2026-02-30T00:00:00Z"; },
    (o) => { o.createdAt = "2026-11-30T25:00:00Z"; },
    (o) => { o.createdAt = "2026-11-30T10:00:00"; },
    (o) => { o.createdAt = new Date("invalid"); },
    (o) => { o.customer.email = "one@example.com,two@example.com"; },
    (o) => { o.customer.phone = "+919876543210"; },
    (o) => { o.customer.pincode = "000000"; }, (o) => { o.customer.country = "US"; },
    (o) => { o.customer.address = ""; }, (o) => { delete o.customer.apartment; },
    (o) => { o.customer.fullName = "Example\r\nInjected"; },
    (o) => { o.items = []; }, (o) => { o.items = Array(201).fill(o.items[0]); },
    (o) => { o.items[0].quantity = -1; }, (o) => { o.items[0].quantity = 1.5; },
    (o) => { o.items[0].unitPricePaise = 0; }, (o) => { o.items[0].unitPricePaise = NaN; },
    (o) => { o.items[0].unitPricePaise = Infinity; },
    (o) => { o.items[0].unitPricePaise = Number.MAX_SAFE_INTEGER; },
    (o) => { o.items[0].lineTotalPaise = 1; },
    (o) => { o.items[0].name = ""; }, (o) => { o.items[0].size = null; },
    (o) => { o.customer = "{"; }, (o) => { o.items = "["; },
    (o) => { o.pricing = "{"; }, (o) => { delete o.pricing; },
    (o) => { o.items = " ".repeat(100001); },
  ];
  for (const mutate of mutations) rejectedOrder(mutate);
});

test("snapshot discrepancies, unsupported versions and unsafe arithmetic are rejected", () => {
  for (const mutate of [
    (o) => { o.pricing.version = 4; }, (o) => { o.pricing.version = "3"; },
    (o) => { o.pricing.subtotalPaise++; }, (o) => { o.pricing.totalPaise++; },
    (o) => { o.pricing.deliveryPaise++; }, (o) => { o.pricing.deliveryPaise = -1; },
    (o) => { o.pricing.deliveryGstIncludedPaise = 3457; },
    (o) => { o.pricing.oilSubtotalPaise = 108691; },
    (o) => { o.pricing.oilSubtotalPaise = 0; },
    (o) => { o.pricing.oilGstPaise = 5177; },
    (o) => { o.pricing.oilGstPercent = 18; },
    (o) => { o.pricing.productAmountPaise++; }, (o) => { o.pricing.gstPaise++; },
    (o) => { o.pricing.gstPercent = 18; }, (o) => { o.pricing.priceIncludesGst = false; },
    (o) => { o.pricing.taxStatus = "partially_configured"; },
    (o) => { o.pricing.pendingTaxProductIds = ["unresolved"]; },
    (o) => { o.pricing.pendingTaxProductIds = null; },
    (o) => { o.pricing.productAmountPaise = Number.MAX_SAFE_INTEGER; },
  ]) rejectedOrder(mutate);
  for (const version of [1, 2]) {
    const order = savedOrder(version);
    order.pricing.priceIncludesGst = version === 1;
    assert.throws(() => buildCustomerAcknowledgement(order, configuration()));
  }
  const overflow = savedOrder(null);
  overflow.items.forEach((line) => { line.quantity = 1; line.unitPricePaise = Number.MAX_SAFE_INTEGER; });
  overflow.amountPaise = Number.MAX_SAFE_INTEGER;
  assert.throws(() => buildCustomerAcknowledgement(overflow, configuration()));
});

test("v1/v2/v3 round GST per saved line, including quantity, rather than per unit or subtotal", async () => {
  // v1: round(30/20) + round(10/20) = 3; subtotal rounding = 2,
  // unit rounding = 4. v2/v3: round(33/21) + round(11/21) = 3,
  // subtotal rounding = 2, unit rounding = 4.
  for (const version of [1, 2, 3]) {
    const order = roundingOrder(version);
    const built = buildCustomerAcknowledgement(order, configuration());
    assert.equal(built.params.oilGst, "₹0.03");
    assert.equal(built.params.orderTotal, version === 1 ? "₹0.43" : "₹0.44");
    let sentBody;
    const outcome = await sendCustomerAcknowledgement({ id: jobId, delivery: built }, configuration().key,
      async (_url, options) => { sentBody = JSON.parse(options.body); return accepted(); });
    assert.equal(outcome.error, null);
    assert.deepEqual(sentBody.params, built.params);
    for (const wrongTax of [2, 4]) {
      const wrong = copy(order);
      wrong.pricing.oilGstPaise = wrongTax;
      if (version === 1) wrong.pricing.totalPaise = wrong.amountPaise = 40 + wrongTax;
      if (version === 3) {
        wrong.pricing.gstPaise = wrongTax;
        wrong.pricing.productAmountPaise = 44 - wrongTax;
      }
      assert.throws(() => buildCustomerAcknowledgement(wrong, configuration()));
    }
  }
});

test("v3 rejects impossible all-product GST even when product/GST components and paid totals add up", () => {
  for (const tax of [0, 1, 5175, 5177, 108690]) {
    const order = savedOrder();
    Object.assign(order.pricing, {
      oilSubtotalPaise: 0, oilGstPaise: 0, gstPaise: tax, productAmountPaise: 108690 - tax,
    });
    assert.throws(() => buildCustomerAcknowledgement(order, configuration()));
  }
});

test("historical oil attribution uses saved pending IDs, not product names or current catalogue", () => {
  for (const version of [1, 2]) {
    const order = savedOrder(version);
    order.items[0].name = "A historical non-oil-looking label";
    order.items[1].name = "Oil in a historical label";
    assert.doesNotThrow(() => buildCustomerAcknowledgement(order, configuration()));
    // Each fake oil amount/rate is mathematically plausible in isolation, but
    // the snapshot explicitly identifies this second product as a non-oil.
    order.pricing.oilSubtotalPaise = 24690;
    order.pricing.oilGstPaise = version === 1 ? 1235 : 1176;
    order.pricing.totalPaise = order.amountPaise = 112146 + (version === 1 ? 1235 : 0);
    assert.throws(() => buildCustomerAcknowledgement(order, configuration()));
  }
});

test("legacy imports without saved line identities use aggregate rounding bounds, not guessed categories", () => {
  for (const version of [1, 2]) {
    const order = savedOrder(version);
    order.items.forEach((line) => { delete line.productId; });
    assert.doesNotThrow(() => buildCustomerAcknowledgement(order, configuration()));
    for (const wrongTax of [0, 1, 5000]) {
      const wrong = copy(order);
      wrong.pricing.oilGstPaise = wrongTax;
      wrong.pricing.totalPaise = wrong.amountPaise = 112146 + (version === 1 ? wrongTax : 0);
      assert.throws(() => buildCustomerAcknowledgement(wrong, configuration()));
    }
  }
  const impossibleSubset = savedOrder(2);
  impossibleSubset.items.forEach((line) => { delete line.productId; });
  impossibleSubset.pricing.oilSubtotalPaise = 1;
  impossibleSubset.pricing.oilGstPaise = 0;
  assert.throws(() => buildCustomerAcknowledgement(impossibleSubset, configuration()));
});

test("v3 oil components and any declared delivery GST obey their own saved 5% arithmetic", () => {
  for (const wrongOilTax of [0, 1, 3999, 4001, 5000]) {
    const order = savedOrder();
    order.pricing.oilGstPaise = wrongOilTax;
    assert.throws(() => buildCustomerAcknowledgement(order, configuration()));
  }
  for (const version of [1, 2, 3]) {
    for (const wrongDeliveryTax of [0, 1, 164, 166, 3456]) {
      const order = savedOrder(version);
      order.pricing.deliveryGstIncludedPaise = wrongDeliveryTax;
      assert.throws(() => buildCustomerAcknowledgement(order, configuration()));
    }
    const noDeclaredDeliveryTax = savedOrder(version);
    noDeclaredDeliveryTax.pricing.deliveryGstIncludedPaise = null;
    assert.doesNotThrow(() => buildCustomerAcknowledgement(noDeclaredDeliveryTax, configuration()));
  }
});

test("frozen all-product GST is checked against saved formatted lines before fetch", async () => {
  let calls = 0;
  const forbiddenFetch = async () => { calls++; throw new Error("Must not transmit"); };
  for (const wrongTax of ["₹0", "₹0.01", "₹51.75", "₹51.77", "₹1,086.90"]) {
    const input = copy(job());
    input.delivery.params.oilGst = wrongTax;
    const outcome = await sendCustomerAcknowledgement(input, configuration().key, forbiddenFetch);
    assert.equal(outcome.error, "Invalid customer acknowledgement. Nothing was sent.");
  }
  for (const wrongTax of ["₹0.02", "₹0.04"]) {
    const input = { id: jobId, delivery: copy(buildCustomerAcknowledgement(roundingOrder(3), configuration())) };
    input.delivery.params.oilGst = wrongTax;
    assert.ok((await sendCustomerAcknowledgement(input, configuration().key, forbiddenFetch)).error);
  }
  assert.equal(calls, 0);
});

test("frozen oil-only GST respects historical bounds without assuming every saved line is an oil", async () => {
  let calls = 0;
  const forbiddenFetch = async () => { calls++; throw new Error("Must not transmit"); };
  for (const version of [1, 2]) {
    const built = buildCustomerAcknowledgement(savedOrder(version), configuration());
    // The real mixed-order oil tax differs from rounding all saved products.
    assert.equal((await sendCustomerAcknowledgement({ id: jobId, delivery: built }, configuration().key, async () => accepted())).error, null);
    const tooHigh = copy(built);
    tooHigh.params.oilGst = version === 1 ? "₹54.36" : "₹51.77";
    if (version === 1) tooHigh.params.orderTotal = "₹1,175.82";
    assert.ok((await sendCustomerAcknowledgement({ id: jobId, delivery: tooHigh }, configuration().key, forbiddenFetch)).error);
    const single = roundingOrder(version);
    single.items.pop();
    Object.assign(single.pricing, {
      subtotalPaise: version === 1 ? 30 : 33, oilSubtotalPaise: version === 1 ? 30 : 33,
      oilGstPaise: 2, totalPaise: version === 1 ? 32 : 33,
    });
    single.amountPaise = single.pricing.totalPaise;
    const wrongSingle = copy(buildCustomerAcknowledgement(single, configuration()));
    wrongSingle.params.oilGst = "₹0.01";
    if (version === 1) wrongSingle.params.orderTotal = "₹0.31";
    assert.ok((await sendCustomerAcknowledgement({ id: jobId, delivery: wrongSingle }, configuration().key, forbiddenFetch)).error);
  }
  assert.equal(calls, 0);
});

test("GST calculation keeps safe-integer paise exact without unsafe intermediate multiplication", async () => {
  const order = savedOrder();
  order.items = [{ name: "Saved large amount", quantity: 1, unitPricePaise: Number.MAX_SAFE_INTEGER }];
  Object.assign(order.pricing, {
    subtotalPaise: Number.MAX_SAFE_INTEGER, oilSubtotalPaise: Number.MAX_SAFE_INTEGER,
    oilGstPaise: 428914250225761, gstPaise: 428914250225761, productAmountPaise: 8578285004515230,
    deliveryPaise: 0, deliveryGstIncludedPaise: 0, totalPaise: Number.MAX_SAFE_INTEGER,
  });
  order.amountPaise = Number.MAX_SAFE_INTEGER;
  const built = buildCustomerAcknowledgement(order, configuration());
  assert.equal(built.params.oilGst, "₹42,89,14,25,02,257.61");
  assert.equal((await sendCustomerAcknowledgement({ id: jobId, delivery: built }, configuration().key, async () => accepted())).error, null);
});

test("safe integer paise retain their last cent through formatting and persisted send validation", async () => {
  const order = savedOrder(null);
  order.items = [{ name: "Historical saved amount", quantity: 1, unitPricePaise: Number.MAX_SAFE_INTEGER }];
  order.amountPaise = Number.MAX_SAFE_INTEGER;
  const result = buildCustomerAcknowledgement(order, configuration());
  assert.equal(result.params.orderTotal, "₹9,00,71,99,25,47,409.91");
  assert.equal(result.params.items[0].lineTotal, result.params.orderTotal);
  assert.equal((await sendCustomerAcknowledgement({ id: jobId, delivery: result }, configuration().key, async () => accepted())).error, null);
});

test("sender posts the native template with a JSON UUID idempotency header and bounded signal", async () => {
  const input = job();
  let calls = 0;
  const result = await sendCustomerAcknowledgement(input, configuration().key, async (url, options) => {
    calls++;
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(options.method, "POST");
    assert.deepEqual(options.headers, {
      "api-key": "synthetic-test-key", "Content-Type": "application/json", Accept: "application/json",
    });
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(options.signal.aborted, false);
    const body = JSON.parse(options.body);
    assert.deepEqual(body, {
      sender: { email: "orders@example.com", name: "Example Shop" },
      replyTo: { email: "help@example.com" },
      to: [{ email: "customer@example.com", name: "Example Customer" }],
      templateId: 17, params: input.delivery.params, headers: { idempotencyKey: jobId },
    });
    assert.equal(body.htmlContent, undefined);
    assert.equal(body.textContent, undefined);
    assert.equal(body.bcc, undefined);
    assert.equal(body.cc, undefined);
    assert.equal(body.key, undefined);
    return accepted();
  });
  assert.equal(calls, 1);
  assert.deepEqual(result, { error: null, providerMessageId: "<synthetic.123@example.com>" });
});

test("canonical requests are stable after JSONB key reordering and optional reply/delivery labels can be absent", async () => {
  const original = copy(job());
  delete original.delivery.replyTo;
  delete original.delivery.params.deliveryLabel;
  const reverse = (value) => Array.isArray(value) ? value.map(reverse)
    : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).reverse().map(([key, child]) => [key, reverse(child)])) : value;
  const bodies = [];
  const fetcher = async (_url, options) => { bodies.push(options.body); return accepted(); };
  assert.equal((await sendCustomerAcknowledgement(original, configuration().key, fetcher)).error, null);
  assert.equal((await sendCustomerAcknowledgement(reverse(original), configuration().key, fetcher)).error, null);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0], bodies[1]);
  assert.equal(JSON.parse(bodies[0]).replyTo, undefined);
  assert.equal(JSON.parse(bodies[0]).params.deliveryLabel, undefined);
});

test("malformed persisted jobs are rejected before the injected fetcher can be called", async () => {
  const mutations = [
    (j) => { j.id = "not-a-uuid"; }, (j) => { j.id = "22222222-2222-4222-2222-222222222222"; },
    (j) => { j.delivery.provider = "other"; }, (j) => { j.delivery.templateId = 0; },
    (j) => { j.delivery.templateId = 17.5; }, (j) => { j.delivery.from = "invalid"; },
    (j) => { j.delivery.fromName = "Shop\r\nInjected"; }, (j) => { j.delivery.replyTo = "invalid"; },
    (j) => { j.delivery.to = []; }, (j) => { j.delivery.to.push("other@example.com"); },
    (j) => { j.delivery.to = ["other@example.com"]; },
    (j) => { j.delivery.params.customer.email = "invalid"; },
    (j) => { j.delivery.params.customer.country = "US"; },
    (j) => { j.delivery.params.createdAt = "2026-02-30T00:00:00Z"; },
    (j) => { j.delivery.params.orderDate = "today"; },
    (j) => { j.delivery.params.currency = "USD"; }, (j) => { j.delivery.params.isSample = true; },
    (j) => { j.delivery.params.items = []; }, (j) => { j.delivery.params.items[0].quantity = 0; },
    (j) => { j.delivery.params.items[0].quantity = 11; },
    (j) => { j.delivery.params.items[0].lineTotal = "₹840.00"; },
    (j) => { j.delivery.params.items[0].lineTotal = "₹8,40"; },
    (j) => { j.delivery.params.items[0].lineTotal = "840"; },
    (j) => { j.delivery.params.itemsSubtotal = "₹1,086.91"; },
    (j) => { j.delivery.params.orderTotal = "₹1,121.47"; },
    (j) => { j.delivery.params.deliveryTotal = "₹49"; },
    (j) => { j.delivery.params.deliveryLabel = "GST inclusive"; },
    (j) => { j.delivery.params.oilGst = "₹9,999"; },
    (j) => { j.delivery.params.showOilGst = false; },
    (j) => { j.delivery.params.oilGstLabel = "GST 18%"; },
  ];
  let calls = 0;
  const forbiddenFetch = async () => { calls++; throw new Error("Should not send"); };
  for (const mutate of mutations) {
    const input = copy(job());
    mutate(input);
    assert.deepEqual(await sendCustomerAcknowledgement(input, configuration().key, forbiddenFetch), {
      error: "Invalid customer acknowledgement. Nothing was sent.",
    });
  }
  for (const value of [null, {}, [], { id: jobId }]) {
    assert.ok((await sendCustomerAcknowledgement(value, configuration().key, forbiddenFetch)).error);
  }
  for (const key of ["", " secret ", "secret\nInjected", null]) {
    assert.ok((await sendCustomerAcknowledgement(job(), key, forbiddenFetch)).error);
  }
  assert.equal(calls, 0);
});

test("duplicate_parameter accepts an immutable valid UUID/request pair within the parent retry window", async () => {
  // The parent persists this pair and guards its firstAttemptAt + 25-minute cutoff.
  const stable = job();
  for (const status of [400, 409]) {
    assert.deepEqual(await sendCustomerAcknowledgement(stable, configuration().key,
      async () => response(status, { code: "duplicate_parameter", message: "Do not retain this raw provider payload" })), { error: null });
  }
  const failure = await sendCustomerAcknowledgement(stable, configuration().key,
    async () => response(500, { code: "duplicate_parameter" }));
  assert.ok(failure.error);
});

test("provider failures and uncertain outcomes expose no customer data, key or raw payload", async () => {
  const sensitive = "customer@example.com synthetic-test-key secret-provider-payload";
  for (const fetcher of [
    async () => response(400, { code: "invalid_parameter", message: sensitive }),
    async () => response(429, { message: sensitive }),
    async () => response(503, { message: sensitive }),
    async () => new Response(sensitive, { status: 502 }),
    async () => response(201, { message: sensitive }),
    async () => response(201, { messageId: "bad id\r\nInjected", message: sensitive }),
    async () => response(201, { messageId: "x".repeat(513) }),
    async () => new Response(null, { status: 204 }),
    async () => { throw new Error(sensitive); },
    async () => { throw new DOMException(sensitive, "TimeoutError"); },
  ]) {
    const result = await sendCustomerAcknowledgement(job(), configuration().key, fetcher);
    assert.equal(typeof result.error, "string");
    assert.deepEqual(Object.keys(result), ["error"]);
    assert.doesNotMatch(result.error, /customer@example|synthetic-test-key|secret-provider-payload|Injected/);
  }
});
