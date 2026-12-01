import assert from "node:assert/strict";
import test from "node:test";
import { sellerOrderEmail } from "../src/lib/seller-order-email.ts";

const order = { id: "7dcfc4de-8927-4e6e-9f01-042f6e93fbcd", receipt: "asal_preview_001", amountPaise: 116900 };

test("seller alert matches the customer acknowledgement branding with a secure order action", () => {
  const html = sellerOrderEmail(order);
  assert.match(html, /src="https:\/\/asaliyarkaiangadi\.in\/images\/asal-social\.png"/);
  assert.match(html, /alt="Asal Iyarkai Angadi — Oils &amp; traditional foods"/);
  assert.match(html, /width="600" height="315"/);
  assert.match(html, /max-width:600px/);
  assert.match(html, /height:auto/);
  for (const color of ["#f2f1eb", "#fffdf8", "#153e35", "#80612c", "#a47b31"]) assert.ok(html.includes(color));
  assert.match(html, /font-family:Georgia/);
  assert.match(html, /<h1[^>]*>New paid order<\/h1>/);
  assert.match(html, /Order number<\/strong><br>asal_preview_001/);
  assert.match(html, /Total paid/);
  assert.match(html, /₹1,169/);
  assert.ok(html.includes(`href="https://asaliyarkaiangadi.in/admin/orders?order=${order.id}"`));
  assert.match(html, /View order &amp; fulfilment/);
  assert.match(html, /owner notification, not a customer receipt/);
  assert.doesNotMatch(html, /<script|<form|<iframe|object-fit:\s*cover|background-image/i);
});

test("seller alert escapes receipt text and encodes dashboard IDs instead of inserting markup", () => {
  const html = sellerOrderEmail({ ...order, receipt: `<img src=x onerror="alert('x')"> & order`, id: `x" onclick="alert('x')` });
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(&#39;x&#39;\)&quot;&gt; &amp; order/);
  assert.ok(html.includes(`order=${encodeURIComponent(`x" onclick="alert('x')`).replaceAll("'", "&#39;")}"`));
  assert.doesNotMatch(html, /<img src=x|href="[^"]*" onclick=/);
});

test("seller alert displays saved amounts including paise and Indian digit grouping", () => {
  assert.match(sellerOrderEmail({ ...order, amountPaise: 12345 }), /₹123\.45/);
  assert.match(sellerOrderEmail({ ...order, amountPaise: 12350 }), /₹123\.50/);
  assert.match(sellerOrderEmail({ ...order, amountPaise: 12345678 }), /₹1,23,456\.78/);
});
