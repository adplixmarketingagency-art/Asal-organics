import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(`../docs/emails/${name}`, import.meta.url), "utf8");

test("customer email uses the exact Asal sharing banner in a responsive, readable layout", () => {
  const html = read("asal-order-received.html");
  assert.match(html, /src="https:\/\/asaliyarkaiangadi\.in\/images\/asal-social\.png"/);
  assert.match(html, /alt="Asal Iyarkai Angadi — Oils &amp; traditional foods"/);
  assert.match(html, /width="600" height="315"/);
  assert.match(html, /max-width:600px/);
  assert.match(html, /height:auto/);
  assert.match(html, /<h1[^>]*>Order received<\/h1>/);
  assert.match(html, /<th[^>]*scope="col"[^>]*>Item<\/th>/);
  assert.match(html, /<th[^>]*scope="col"[^>]*>Amount<\/th>/);
  assert.doesNotMatch(html, /<script|<form|<iframe|object-fit:\s*cover|background-image/i);
});

test("Brevo template keeps variable escaping and supports repeated items and optional details", () => {
  const html = read("asal-order-received.html");
  const text = read("asal-order-received.txt");
  for (const template of [html, text]) {
    for (const token of ["params.receipt", "params.orderDate", "params.customer.fullName",
      "params.customer.address", "params.customer.city", "params.customer.state",
      "params.customer.pincode", "params.customer.phone", "params.customer.email",
      "item.name", "item.size", "item.quantity", "item.lineTotal",
      "params.itemsSubtotal", "params.deliveryTotal", "params.orderTotal", "params.oilGstLabel", "params.oilGst"]) {
      assert.ok(template.includes(`{{ ${token} }}`), token);
    }
    assert.match(template, /{% for item in params\.items %}[\s\S]*{% endfor %}/);
    assert.match(template, /{% if params\.customer\.apartment %}[\s\S]*{% endif %}/);
    assert.match(template, /{% if params\.showOilGst %}[\s\S]*{% endif %}/);
    assert.doesNotMatch(template, /\|\s*safe\b|autoescape\s+off|\/admin\/orders/);
    assert.match(template, /payment has been received/i);
    assert.match(template, /not a dispatch confirmation or a tax invoice/i);
  }
});

test("example is synthetic and reflects a paid order with stored GST-inclusive prices", () => {
  const sample = JSON.parse(read("asal-order-received.example.json"));
  assert.equal(sample.customer.email, "sample.customer@example.com");
  assert.equal(sample.isSample, true);
  assert.match(sample.receipt, /preview/);
  assert.equal(sample.items.length, 2);
  assert.deepEqual(sample.items.map(({ name, quantity, lineTotal }) => [name, quantity, lineTotal]), [
    ["Coconut Oil", 1, "₹420"],
    ["Sesame Oil", 1, "₹560"],
  ]);
  assert.equal(sample.itemsSubtotal, "₹980");
  assert.equal(sample.deliveryTotal, "₹49");
  assert.equal(sample.orderTotal, "₹1,029");
  assert.equal(sample.showOilGst, true);
  assert.equal(sample.oilGstLabel, "GST (5%, included)");
  assert.equal(sample.oilGst, "₹46.67");
  assert.equal(420 + 560 + 49, 1029);
});

test("sample sends explicitly disclaim real orders and payments in HTML and plain text", () => {
  for (const filename of ["asal-order-received.html", "asal-order-received.txt"]) {
    const template = read(filename);
    assert.match(template, /{% if params\.isSample %}[\s\S]*SAMPLE EMAIL[\s\S]*No real order was placed and no payment was taken[\s\S]*{% endif %}/);
    assert.match(template, /{% if params\.isSample %}[\s\S]*{% else %}[\s\S]*payment has been received[\s\S]*{% endif %}/);
    assert.match(template, /{% if params\.isSample %}Total \(sample\){% else %}Total paid{% endif %}/);
  }
});
