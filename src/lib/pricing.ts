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

/**
 * The headline figure for a whole product: its cheapest variant once every
 * discount is applied, and what to say about it.
 *
 * Computed across all variants rather than by discounting the cheapest one,
 * because a discount that reaches only the full bottle can change which size
 * is actually cheapest, and because a card whose "from" price is an
 * undiscounted decant must not claim a discount it is not giving.
 */
export function priceProduct(
  variants: DiscountableVariant[],
  product: ProductDiscount | null | undefined,
  now: Date = new Date()
): {
  price: number | null;
  compareAt: number | null;
  /** Percent off the cheapest variant; 0 when that one is not discounted. */
  percentOff: number;
  /** The best percent off anything, for a product with mixed sizes. */
  bestPercentOff: number;
} {
  if (variants.length === 0) {
    return { price: null, compareAt: null, percentOff: 0, bestPercentOff: 0 };
  }

  const priced = variants.map((v) => priceVariant(v, product, now));
  const cheapest = priced.reduce((best, p) => (p.price < best.price ? p : best));
  const bestPercentOff = priced.reduce((best, p) => Math.max(best, p.percentOff), 0);

  return {
    price: cheapest.price,
    compareAt: cheapest.compareAt,
    percentOff: cheapest.percentOff,
    bestPercentOff,
  };
}

/** Rounded to whole rupees, which is the unit everything else is charged in. */
export function discountedPrice(price: number, percent: number): number {
  if (percent <= 0) return price;
  return Math.max(0, Math.round(price * (1 - percent / 100)));
}

/** Only variants that opt in are reached by the product's discount. */
export type DiscountableVariant = {
  price: number;
  compareAtPrice?: number | null;
  discountApplies?: boolean;
};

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
  variant: DiscountableVariant,
  product: ProductDiscount | null | undefined,
  now: Date = new Date()
): VariantPricing {
  // A discount is set once on the product but need not reach every size — a
  // full bottle is often cut while decants, already priced keenly, are not.
  const percentOff =
    variant.discountApplies === false ? 0 : activeDiscount(product, now);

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
