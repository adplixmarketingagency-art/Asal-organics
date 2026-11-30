import { Minus, Plus } from "lucide-react";
import { MAX_ITEM_QUANTITY } from "@/lib/cart";

export function QuantityStepper({ label, value, onChange }: {
  label: string;
  value: number;
  onChange: (quantity: number) => void;
}) {
  return <div className="product-quantity-control" role="group" aria-label={`${label} quantity`}>
    <span className="quantity-label">Qty</span>
    <div className="quantity-stepper">
      <button type="button" aria-label={`Decrease ${label} quantity`} disabled={value <= 1} onClick={() => onChange(Math.max(1, value - 1))}>
        <Minus size={14} aria-hidden="true" />
      </button>
      <output className="quantity-value" aria-live="polite" aria-atomic="true">{value}</output>
      <button type="button" aria-label={`Increase ${label} quantity`} disabled={value >= MAX_ITEM_QUANTITY} onClick={() => onChange(Math.min(MAX_ITEM_QUANTITY, value + 1))}>
        <Plus size={14} aria-hidden="true" />
      </button>
    </div>
  </div>;
}
