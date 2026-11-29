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
  // A bundle's size is the total across its contents, which is not what the
  // customer is choosing between, so it is left out of the label.
  if (type === "BUNDLE") return "Gift Set";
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
