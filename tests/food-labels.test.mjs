import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { foodLabelReview } from "../src/content/food-labels.ts";
import { products } from "../src/content/products.ts";
import { productImages } from "../src/content/product-images.ts";
import { productDescription, productBreadcrumbs } from "../src/lib/product-pages.ts";

const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("food names identify the powder, flour and rice already described in Tamil", () => {
  for (const [id, english, tamil] of [
    ["turmeric", "Turmeric Powder", "தூள்"],
    ["ragi", "Ragi Flour", "மாவு"],
    ["bajra", "Bajra Flour", "மாவு"],
    ["karuppu-kavuni", "Karuppu Kavuni Rice", "அரிசி"],
    ["mapillai-samba", "Mapillai Samba Rice", "அரிசி"],
    ["seera-samba", "Seera Samba Rice (Vasanai)", "அரிசி"],
  ]) {
    const product = products.find((item) => item.id === id);
    assert.equal(product.name, english);
    assert.ok(product.tamilName.includes(tamil));
    assert.ok(productDescription(product).includes(english));
    assert.equal(productBreadcrumbs(product).itemListElement.at(-1).name, english);
  }
});

test("owner launch approval records readiness without claiming independent certification", () => {
  assert.equal(foodLabelReview.readyForSale, true);
  assert.equal(foodLabelReview.approvedOn, "2026-12-01");
  assert.match(foodLabelReview.approvalBasis, /Owner confirmation/);
  assert.match(foodLabelReview.notice, /contact us before placing your order/);
  for (const required of ["ingredients", "allergens", "nutrition", "vegetarian/non-vegetarian", "FSSAI", "consumer-care", "storage", "where applicable"]) {
    assert.ok(foodLabelReview.pendingDetails.includes(required), required);
  }
  assert.match(foodLabelReview.pendingDetails, /No allergen-free status is claimed/);
  assert.match(foodLabelReview.imageNotice, /label information on the product packaging/);
  assert.match(foodLabelReview.brandNotice, /certification has not been verified/);
  assert.doesNotMatch(foodLabelReview.brandNotice, /preview catalogue/);
  for (const file of ["src/app/products/[id]/page.tsx", "src/components/StorefrontDialogs.tsx"]) {
    assert.doesNotMatch(source(file), /ProductLabelNotice/);
  }
  assert.match(source("src/lib/payment-config.ts"), /foodLabelReview.readyForSale && catalogueApproved/);
  assert.match(source("src/components/Editorial.tsx"), /foodLabelReview.brandNotice/);
  assert.doesNotMatch(source("src/components/BrandWordmark.tsx"), /®|brand-registration/);
});

test("quick view keeps shopping actions and GST notice but not the repeated preview warning", () => {
  const dialogs = source("src/components/StorefrontDialogs.tsx");
  const popup = dialogs.split('if (dialog.type === "product") {')[1]
    .split('return <Modal title={dialog.type === "search"')[0];
  assert.doesNotMatch(popup, /preview-notice|You can prepare your bag and review checkout|Sandbox checkout may be enabled for testing/);
  assert.match(popup, /Full product details/);
  assert.match(dialogs, /getLowestPriceProductVariant\(dialog.product.id\)/);
  assert.match(popup, /<QuantityStepper label=\{product.name\} value=\{quantity\} onChange=\{setQuantity\} \/>/);
  assert.match(popup, /addItem\(product.id, variant\?\.id, quantity\)/);
  assert.match(popup, /Add \$\{quantity > 1 \? `\$\{quantity\} × ` : ""\}\$\{variant.size\} to bag/);
  assert.match(popup, /Save to your favourites/);
  assert.match(popup, /productTaxNote/);
});

test("existing bottle images remain available while the owner prepares replacements", () => {
  const publicAssets = readdirSync(new URL("../public/", import.meta.url), { recursive: true });
  assert.equal(publicAssets.filter((path) => /bottle.*\.webp$/.test(path)).length, 14);
  for (const id of ["groundnut", "sesame", "coconut", "wood-groundnut", "wood-sesame", "wood-coconut"]) {
    assert.equal(productImages[id].kind, "packaging");
  }
  for (const asset of ["groundnut-bottle", "groundnut-bottle-v2", "gingelly-bottle", "coconut-bottle", "wood-groundnut-bottle", "wood-gingelly-bottle", "wood-coconut-bottle"]) {
    for (const size of [240, 800]) {
      const bytes = readFileSync(new URL(`../public/images/products/${asset}-${size}.webp`, import.meta.url));
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    }
  }
  assert.match(source("src/lib/payment-config.ts"), /foodLabelReview.readyForSale && catalogueApproved/);
});
