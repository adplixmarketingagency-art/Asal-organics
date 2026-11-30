import assert from "node:assert/strict";
import test from "node:test";
import { getCartSummary } from "../src/lib/cart.ts";
import { products, productVariantsFor } from "../src/content/products.ts";
import { getCheckoutPricing, formatMoneyPaise } from "../src/lib/checkout-pricing.ts";
import { readFileSync } from "node:fs";

const price = (items) => getCheckoutPricing(getCartSummary(items));

test("listed oil price includes 5% GST; checkout shows the extracted breakdown without adding tax", () => {
  const pricing = price([{ productId: "groundnut", quantity: 1 }]);
  assert.equal(pricing.version, 3);
  assert.equal(pricing.priceIncludesGst, true);
  assert.equal(pricing.subtotalPaise, 42000);
  assert.equal(pricing.productAmountPaise, 40000);
  assert.equal(pricing.gstPercent, 5);
  assert.equal(pricing.gstPaise, 2000);
  assert.equal(pricing.oilGstPaise, 2000);
  assert.equal(pricing.deliveryPaise, 4900);
  assert.equal(pricing.deliveryGstIncludedPaise, 233);
  assert.equal(pricing.totalPaise, 46900);
  assert.equal(pricing.taxStatus, "all_products_5_percent_included");
});

test("every catalogue pack has 5% GST included and delivery is charged once", () => {
  const pricedProducts = products.filter((product) => productVariantsFor(product).length);
  assert.ok(pricedProducts.length > 6);
  for (const product of pricedProducts) for (const variant of productVariantsFor(product)) {
    const gross = variant.price * 300;
    const pricing = price([{ productId: product.id, variantId: variant.id, quantity: 3 }]);
    const includedGst = Math.round(gross * 5 / 105);
    assert.equal(pricing.gstPaise, includedGst, `${product.id} ${variant.id}`);
    assert.equal(pricing.productAmountPaise + pricing.gstPaise, gross);
    assert.equal(pricing.deliveryPaise, 4900);
    assert.equal(pricing.totalPaise, gross + 4900);
    assert.deepEqual(pricing.pendingTaxProductIds, []);
  }
  const multiple = price(pricedProducts.map(({ id }) => ({ productId: id, quantity: 1 })));
  assert.equal(multiple.deliveryPaise, 4900);
  assert.equal(multiple.productAmountPaise + multiple.gstPaise, multiple.subtotalPaise);
  assert.equal(multiple.totalPaise, multiple.subtotalPaise + 4900);
});

test("mixed and non-oil bags show 5% GST as included without changing the payable total", () => {
  const pricing = price([{ productId: "groundnut", quantity: 1 }, { productId: "paneer", quantity: 1 }]);
  assert.equal(pricing.oilSubtotalPaise, 42000);
  assert.equal(pricing.oilGstPaise, 2000);
  assert.equal(pricing.gstPaise, Math.round(42000 * 5 / 105) + Math.round(91000 * 5 / 105));
  assert.equal(pricing.productAmountPaise + pricing.gstPaise, pricing.subtotalPaise);
  assert.equal(pricing.totalPaise, 137900);
  assert.equal(pricing.taxStatus, "all_products_5_percent_included");
  assert.deepEqual(pricing.pendingTaxProductIds, []);
  assert.equal(pricing.deliveryGstIncludedPaise, 233);
  const nonOil = price([{ productId: "paneer", quantity: 1 }]);
  assert.equal(nonOil.oilGstPaise, 0);
  assert.equal(nonOil.gstPaise, Math.round(91000 * 5 / 105));
  assert.equal(nonOil.taxStatus, "all_products_5_percent_included");
});

test("empty bags have no delivery or tax and totals retain exact paise", () => {
  const empty = price([]);
  assert.equal(empty.subtotalPaise, 0);
  assert.equal(empty.oilGstPaise, 0);
  assert.equal(empty.gstPaise, 0);
  assert.equal(empty.productAmountPaise, 0);
  assert.equal(empty.deliveryPaise, 0);
  assert.equal(empty.totalPaise, 0);
  assert.equal(formatMoneyPaise(49000), "₹490");
  assert.equal(formatMoneyPaise(233), "₹2.33");
  assert.equal(formatMoneyPaise(49001), "₹490.01");
});

test("checkout renders the reviewed breakdown and compares payment to the full total", () => {
  const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const summary = source("src/components/CommerceLayout.tsx");
  assert.match(summary, /Product Price \(before GST\)/);
  assert.match(summary, /GST 5% \(included\)/);
  assert.match(summary, /not added again/);
  assert.match(summary, /pricing\.deliveryPaise/);
  assert.match(summary, /pricing\.totalPaise/);
  assert.doesNotMatch(summary, /To be confirmed|Estimated subtotal/);
  assert.match(source("src/components/CheckoutPage.tsx"), /result\.amount !== currentReview\.pricing\.totalPaise/);
  assert.match(source("src/components/AdminOrders.tsx"), /detail\.pricing\.oilGstPaise/);
  assert.match(source("src/components/AdminOrders.tsx"), /priceIncludesGst \? "Oil GST \(5%, included\)" : "Oil GST \(5%\)"/);
  for (const file of ["ProductCard.tsx", "ProductPurchase.tsx", "StorefrontDialogs.tsx"]) {
    assert.match(source(`src/components/${file}`), /productTaxNote/);
  }
});
