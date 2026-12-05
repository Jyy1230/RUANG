import type { ResearchPrice } from "./catalogue";

/** Compact primary offer only; full alternatives and terms stay on Details. */
export function catalogueCardPrice(price: ResearchPrice) {
  const amount = `RM${price.amount.toLocaleString("en-MY", { minimumFractionDigits: price.amount % 1 ? 2 : 0 })}`;
  if (price.kind === "monthly-rental") return `${amount}/month`;
  if (price.kind === "rental-package")
    return `${amount}/${price.periodMonths ?? "—"} months`;
  // Quantity is the price basis, not a promotional or purchase label.
  return price.quantityLabel ? `${amount}/${price.quantityLabel}` : amount;
}
