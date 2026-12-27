/**
 * Offer rules: when a promotion stops being sellable, and the free gift a
 * customer picks with it.
 *
 * Deliberately free of database imports so client components can use it.
 */

/**
 * "Valid until 31st December" means through the end of that day in Sri Lanka,
 * not in UTC. A customer ordering at 9pm Colombo time on the 31st is still
 * inside the offer, even though it is already the 1st in UTC.
 *
 * Returns today's date in Asia/Colombo as YYYY-MM-DD. en-CA is used only
 * because it formats dates in exactly that shape.
 */
export function colomboToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** YYYY-MM-DD strings compare correctly as plain strings. */
export function isExpired(
  availableUntil: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!availableUntil) return false;
  return availableUntil < colomboToday(now);
}

/** Whole days remaining, counting today as 1. Null when there is no end date. */
export function daysRemaining(
  availableUntil: string | null | undefined,
  now: Date = new Date()
): number | null {
  if (!availableUntil) return null;
  const today = colomboToday(now);
  // Parsed as UTC midnight on both sides, so the difference is whole days and
  // carries no timezone offset of its own.
  const end = Date.parse(availableUntil + "T00:00:00Z");
  const start = Date.parse(today + "T00:00:00Z");
  if (Number.isNaN(end) || Number.isNaN(start)) return null;
  return Math.round((end - start) / 86_400_000) + 1;
}

/** "31 December 2026" — the form a customer reads, not an ISO string. */
export function formatOfferDate(availableUntil: string): string {
  const parsed = Date.parse(availableUntil + "T00:00:00Z");
  if (Number.isNaN(parsed)) return availableUntil;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(parsed));
}

/**
 * The line shown beside an offer. Returns null when there is no end date, so
 * an ordinary product says nothing at all.
 */
export function offerDeadlineNote(
  availableUntil: string | null | undefined,
  now: Date = new Date()
): { text: string; urgent: boolean; expired: boolean } | null {
  if (!availableUntil) return null;

  if (isExpired(availableUntil, now)) {
    return { text: "This offer has ended", urgent: false, expired: true };
  }

  const left = daysRemaining(availableUntil, now);
  const date = formatOfferDate(availableUntil);
  const until = `Offer valid until ${date}`;

  if (left === null) return { text: until, urgent: false, expired: false };
  if (left <= 1) return { text: "Last day of this offer", urgent: true, expired: false };
  // A week is close enough to be worth saying out loud; a month is not.
  if (left <= 7) {
    return {
      text: `${left} days left — offer valid until ${date}`,
      urgent: true,
      expired: false,
    };
  }
  return { text: until, urgent: false, expired: false };
}

/** One option per line, blank lines and leading bullets dropped. */
export function giftOptionList(giftOptions: string | null | undefined): string[] {
  if (!giftOptions) return [];
  return giftOptions
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, "").trim())
    .filter(Boolean);
}

/**
 * A cart line's identity. Two of the same bundle with different free gifts are
 * different lines, so the key cannot be the variant alone.
 *
 * Carts saved before gifts existed have no choice recorded and key on the
 * variant exactly as they did before, so they survive this change.
 */
export function cartLineId(variantId: string, giftChoice?: string | null): string {
  return giftChoice ? `${variantId}::${giftChoice}` : variantId;
}
