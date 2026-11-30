import { isExpired } from "@/lib/offers";

/**
 * What a variant actually costs, once a product's discount is taken into
 * account.
 *
 * One module owns this because the number has to agree in five places — the
 * card, the product page, the cart, the checkout summary and the server
 * action that takes the money. A discount shown on the page but not applied
 * when charging is a complaint; applied when charging but not shown is a
 * refund. Both come from working it out twice.
 *
 * The normal price stays in ProductVariant.price and is never rewritten, so
 * ending a sale restores it exactly, and the struck-through figure is always
 * a price this shop really charges rather than one invented for the sale.
 */

export type ProductDiscount = {
  discountPercent: number;
  discountUntil?: string | null;
};

/** The whole percent off, or 0 when there is none running. */
export function activeDiscount(
  product: ProductDiscount | null | undefined,
  now: Date = new Date()
): number {
  if (!product) return 0;
  const percent = Math.round(Number(product.discountPercent) || 0);
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  // A discount left on past its end date quietly costs money every day, so
  // the date is enforced here rather than relying on someone remembering.
  if (isExpired(product.discountUntil, now)) return 0;
  // Clamped rather than trusted: a 150% discount would mean paying customers
  // to take stock away.
  return Math.min(90, percent);
}

/** Rounded to whole rupees, which is the unit everything else is charged in. */
export function discountedPrice(price: number, percent: number): number {
  if (percent <= 0) return price;
  return Math.max(0, Math.round(price * (1 - percent / 100)));
}

export type VariantPricing = {
  /** What the customer pays. */
  price: number;
  /** The figure to strike through, or null when there is nothing to show. */
  compareAt: number | null;
  /** Whole percent off, 0 when nothing is running. */
  percentOff: number;
};

/**
 * Prices one variant.
 *
 * Where a product is both discounted and a bundle with a "worth separately"
 * figure, the struck-through number is the shop's own normal price. It is the
 * claim a customer can check, and showing two struck-through numbers at once
 * reads as a trick rather than a saving.
 */
export function priceVariant(
  variant: { price: number; compareAtPrice?: number | null },
  product: ProductDiscount | null | undefined,
  now: Date = new Date()
): VariantPricing {
  const percentOff = activeDiscount(product, now);

  if (percentOff > 0) {
    return {
      price: discountedPrice(variant.price, percentOff),
      compareAt: variant.price,
      percentOff,
    };
  }

  return {
    price: variant.price,
    compareAt: variant.compareAtPrice ?? null,
    percentOff: 0,
  };
}
