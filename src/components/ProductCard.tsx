"use client";

import { Heart, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { categoryLabel, formatPrice, getLowestPriceProductVariant, getProductVariant, productVariantsFor, quantityLabel, type Product } from "@/content/products";
import { useCart } from "./CartProvider";
import { QuantityStepper } from "./QuantityStepper";
import { productPath } from "@/lib/product-pages";
import { ProductImage } from "./ProductImage";
import { VegetarianMark } from "./VegetarianMark";
import { productTaxNote } from "@/lib/checkout-pricing";

export function ProductCard({ product, saved, onSave, onExplore }: {
  product: Product;
  saved: boolean;
  onSave: () => void;
  onExplore: () => void;
}) {
  const { addItem, ready } = useCart();
  const [variantId, setVariantId] = useState(() => getLowestPriceProductVariant(product.id)?.id);
  const [quantity, setQuantity] = useState(1);
  const variants = productVariantsFor(product);
  const variant = getProductVariant(product.id, variantId);
  return (
    <article className="product-card" data-product={product.id}>
      <div className="product-media">
        <button className="product-media-open" onClick={onExplore} aria-label={`View ${product.name} details`}>
          <ProductImage productId={product.id} />
        </button>
        <button className={`icon-button save-button ${saved ? "is-saved" : ""}`} aria-label={`${saved ? "Unsave" : "Save"} ${product.name}`} aria-pressed={saved} onClick={onSave}>
          <Heart size={18} fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="product-info">
        <p className="product-category product-identity">{categoryLabel(product.category)}<VegetarianMark /></p>
        <h3><Link href={productPath(product)} prefetch={false}>{product.name}</Link></h3>
        <p className="product-tamil" lang="ta">{product.tamilName}</p>
        {variant ? <label className="pack-select">
          <span>Pack size</span>
          <select aria-label={`${product.name} pack size`} value={variant.id} onChange={(event) => setVariantId(event.target.value)}>
            {variants.map((pack) => <option key={pack.id} value={pack.id}>{pack.size} · {formatPrice(pack.price)}</option>)}
          </select>
        </label> : <p className="product-quantity">{quantityLabel(product)}</p>}
        <div className="product-purchase">
          <div className="product-purchase-summary">
            <div className="product-price"><strong aria-live="polite">{variant ? formatPrice(variant.price) : "Price pending"}</strong></div>
            {variant && <QuantityStepper label={product.name} value={quantity} onChange={setQuantity} />}
          </div>
          <button className="product-add" data-analytics="add_to_bag" onClick={() => addItem(product.id, variant?.id, quantity)} disabled={!ready || !variant} aria-label={`Add ${quantity}${quantity > 1 ? " ×" : ""} ${variant ? `${variant.size} ` : ""}${product.name} to bag`}>
            {variant ? <>Add to bag <Plus size={15} /></> : "Unavailable"}
          </button>
        </div>
        <p className="product-tax-note">{productTaxNote}</p>
      </div>
    </article>
  );
}
