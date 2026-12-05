export function formatLKR(amount: number) {
  return `Rs. ${amount.toLocaleString("en-LK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * The kinds of thing a ProductVariant can be. Stored as plain text in SQLite
 * with no CHECK constraint, so adding BUNDLE needed no change to the column.
 */
export type VariantType = "DECANT" | "FULL_BOTTLE" | "BUNDLE";

export function asVariantType(value: string): VariantType {
  return value === "FULL_BOTTLE" || value === "BUNDLE" ? value : "DECANT";
}

export function variantLabel(type: VariantType, sizeMl: number) {
  // A set of four scents is sold at 5ml each or 10ml each, so the size is
  // per bottle inside the set rather than a total. "5ml each" says that in
  // two words and matches how the offer is advertised. A set whose contents
  // are mixed sizes leaves it blank and is just a gift set.
  if (type === "BUNDLE") return sizeMl > 0 ? `${sizeMl}ml each` : "Gift Set";
  return type === "DECANT" ? `${sizeMl}ml Decant` : `${sizeMl}ml Full Bottle`;
}

/**
 * The saving against buying the contents separately, or null when there is
 * nothing honest to claim. A comparison price that is not above the price
 * actually charged is ignored rather than shown as a saving of zero or less:
 * a struck-through number lower than the real one would be a lie.
 */
export function savingOf(
  price: number,
  compareAtPrice: number | null | undefined
): { amount: number; percent: number } | null {
  if (compareAtPrice == null || !Number.isFinite(compareAtPrice)) return null;
  if (compareAtPrice <= price) return null;
  const amount = compareAtPrice - price;
  return { amount, percent: Math.round((amount / compareAtPrice) * 100) };
}

/** One included item per line, blank lines dropped. */
export function bundleLines(bundleIncludes: string | null | undefined): string[] {
  if (!bundleIncludes) return [];
  return bundleIncludes
    .split(/\r?\n/)
    // Someone typing a list will often add their own bullet, so strip it
    // rather than render a dash next to our tick.
    .map((line) => line.replace(/^[-*•]\s*/, "").trim())
    .filter(Boolean);
}
