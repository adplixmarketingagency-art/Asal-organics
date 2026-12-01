"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { formatPrice, getLowestPriceProductVariant, getProductVariant, productVariantsFor, type Product } from "@/content/products";
import { useCart } from "./CartProvider";
import { QuantityStepper } from "./QuantityStepper";
import { productTaxNote } from "@/lib/checkout-pricing";

export function ProductPurchase({ product }: { product: Product }) {
  const { addItem, ready } = useCart();
  const [variantId, setVariantId] = useState(() => getLowestPriceProductVariant(product.id)?.id);
  const [quantity, setQuantity] = useState(1);
  const variants = productVariantsFor(product);
  const variant = getProductVariant(product.id, variantId);
  return <div className="product-page-purchase">
    {variant ? <label className="pack-select">
      <span>Choose your pack</span>
      <select aria-label={`${product.name} pack size`} value={variant.id} onChange={(event) => setVariantId(event.target.value)}>
        {variants.map((pack) => <option key={pack.id} value={pack.id}>{pack.size} · {formatPrice(pack.price)}</option>)}
      </select>
    </label> : <p>Pack prices need confirmation before this product can be added to your bag.</p>}
    <p className="product-page-price" aria-live="polite">{variant ? formatPrice(variant.price) : "Price pending"}</p>
    {variant && <QuantityStepper label={product.name} value={quantity} onChange={setQuantity} />}
    <p className="product-tax-note">{productTaxNote}</p>
    <button className="button button-green full-width" data-analytics="add_to_bag" disabled={!ready || !variant} onClick={() => addItem(product.id, variant?.id, quantity)}>
      <ShoppingBag size={18} />{variant ? `Add ${variant.size} to bag` : "Pack price to be confirmed"}
    </button>
    <noscript><p>Enable JavaScript to prepare a bag. All pack information is available in the table.</p></noscript>
    <Link href="/cart" className="text-link">Review your bag <ArrowRight size={16} /></Link>
  </div>;
}
