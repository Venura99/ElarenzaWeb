import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";

export const DELIVERY_FEE_KEY = "delivery_fee";
export const PAYZY_FEE_PERCENT_KEY = "payzy_fee_percent";
export const FESTIVE_MODE_KEY = "festive_mode";
export const FESTIVE_MESSAGE_KEY = "festive_message";
export const FESTIVE_SNOW_KEY = "festive_snow";
export const FESTIVE_DECOR_KEY = "festive_decor";
export const FESTIVE_SLEIGH_KEY = "festive_sleigh";
export const NEWYEAR_MODE_KEY = "newyear_mode";
export const NEWYEAR_MESSAGE_KEY = "newyear_message";
export const NEWYEAR_COUNTDOWN_KEY = "newyear_countdown";
export const NEWYEAR_FIREWORKS_KEY = "newyear_fireworks";
export const NEWYEAR_DECOR_KEY = "newyear_decor";
export const NEWYEAR_CONFETTI_KEY = "newyear_confetti";
export const BANK_TRANSFER_ENABLED_KEY = "bank_transfer_enabled";
export const BANK_ACCOUNT_NAME_KEY = "bank_account_name";
export const BANK_ACCOUNT_NUMBER_KEY = "bank_account_number";
export const BANK_NAME_KEY = "bank_name";
export const BANK_BRANCH_KEY = "bank_branch";

const DEFAULT_DELIVERY_FEE = 450;
const DEFAULT_PAYZY_FEE_PERCENT = 9;
const DEFAULT_FESTIVE_MESSAGE =
  "Islandwide delivery in time for Christmas — order early to be sure";
const DEFAULT_NEWYEAR_MESSAGE =
  "Ring in 2027 with a scent that is yours alone — islandwide delivery";

async function readNumber(key: string, fallback: number, max: number) {
  const row = await db.query.settings.findFirst({
    where: eq(schema.settings.key, key),
  });
  if (!row) return fallback;

  const parsed = Number(row.value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= max ? parsed : fallback;
}

async function writeValue(key: string, value: string) {
  await db
    .insert(schema.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

export async function getDeliveryFee(): Promise<number> {
  return readNumber(DELIVERY_FEE_KEY, DEFAULT_DELIVERY_FEE, 100000);
}

export async function setDeliveryFee(amount: number) {
  await writeValue(DELIVERY_FEE_KEY, String(amount));
}

/** Percentage Payzy charges, added to card orders. Configurable so a change
 *  in their rate doesn't need a code deploy. */
export async function getPayzyFeePercent(): Promise<number> {
  return readNumber(PAYZY_FEE_PERCENT_KEY, DEFAULT_PAYZY_FEE_PERCENT, 100);
}

export async function setPayzyFeePercent(percent: number) {
  await writeValue(PAYZY_FEE_PERCENT_KEY, String(percent));
}

/**
 * Seasonal styling, switched from the admin panel rather than by deploying.
 *
 * A shop that has to ship code to take its Christmas decorations down tends
 * to still be wearing them in February, so the whole treatment hangs off one
 * stored flag. Off by default, and off restores the ordinary site exactly.
 */
export async function setFestiveMode(enabled: boolean) {
  await writeValue(FESTIVE_MODE_KEY, enabled ? "on" : "off");
}

export async function setFestiveMessage(message: string) {
  await writeValue(FESTIVE_MESSAGE_KEY, message.trim().slice(0, 160));
}

/**
 * Snow and decorations are separate switches under the master flag, so the
 * notice bar and seasonal wording can stay while the heavier dressing comes
 * off — useful in the last week before Christmas, or if the animation ever
 * feels like too much on a slow phone.
 *
 * Both default to on when festive mode is first switched on, since a shop
 * turning it on is asking for the decorations. Reading happens through
 * getSeasonalSettings below, which is why only the writers are here.
 */
async function readFlag(key: string, fallback: boolean) {
  const row = await db.query.settings.findFirst({
    where: eq(schema.settings.key, key),
  });
  if (!row) return fallback;
  return row.value === "on";
}

export async function setFestiveSnow(enabled: boolean) {
  await writeValue(FESTIVE_SNOW_KEY, enabled ? "on" : "off");
}

export async function setFestiveDecor(enabled: boolean) {
  await writeValue(FESTIVE_DECOR_KEY, enabled ? "on" : "off");
}

/**
 * The flying sleigh. Off unless it is switched on, unlike the snow and the
 * decorations: it is a 150KB animation that crosses the whole page, so it is
 * something a shop opts into rather than something that turns up on its own
 * the next time the site deploys.
 */
export async function setFestiveSleigh(enabled: boolean) {
  await writeValue(FESTIVE_SLEIGH_KEY, enabled ? "on" : "off");
}

/**
 * The New Year dressing, switched independently of Christmas.
 *
 * Deliberately a separate set of flags rather than a mode of the Christmas
 * ones: between Boxing Day and the 31st a shop wants both at once, and on
 * the 1st it wants the tree down and the fireworks still going. Tying them
 * together would make that a choice between two wrong answers.
 *
 * Countdown, fireworks and trimmings default on, the same reasoning as the
 * snow and the Christmas decorations: a shop switching New Year mode on is
 * asking for New Year. None of it weighs anything to ship — every piece is
 * drawn in SVG or on a canvas, so there is no download to opt into the way
 * there was with the sleigh.
 */
export async function setNewYearMode(enabled: boolean) {
  await writeValue(NEWYEAR_MODE_KEY, enabled ? "on" : "off");
}

export async function setNewYearMessage(message: string) {
  await writeValue(NEWYEAR_MESSAGE_KEY, message.trim().slice(0, 160));
}

export async function setNewYearCountdown(enabled: boolean) {
  await writeValue(NEWYEAR_COUNTDOWN_KEY, enabled ? "on" : "off");
}

export async function setNewYearFireworks(enabled: boolean) {
  await writeValue(NEWYEAR_FIREWORKS_KEY, enabled ? "on" : "off");
}

export async function setNewYearDecor(enabled: boolean) {
  await writeValue(NEWYEAR_DECOR_KEY, enabled ? "on" : "off");
}

export async function setNewYearConfetti(enabled: boolean) {
  await writeValue(NEWYEAR_CONFETTI_KEY, enabled ? "on" : "off");
}

/**
 * Every seasonal flag in one round trip.
 *
 * The site layout wraps every page, so reading these one at a time cost one
 * separate query to Turso each, on every single page view — a fetch, a round
 * trip and a round of serialising apiece, before the page had rendered
 * anything. On Workers that is charged against the request's budget and was
 * enough to tip heavier pages over it.
 *
 * One query returns all eleven, so adding to either season costs nothing: it is
 * the same single query with a longer key list. It is the only reader: the
 * admin panel used to fetch its five checkboxes one key at a time, which was
 * five round trips to render one form.
 */
export type FestiveSettings = {
  mode: boolean;
  message: string;
  snow: boolean;
  decorations: boolean;
  sleigh: boolean;
};

export type NewYearSettings = {
  mode: boolean;
  message: string;
  countdown: boolean;
  fireworks: boolean;
  decorations: boolean;
  confetti: boolean;
};

export type SeasonalSettings = {
  festive: FestiveSettings;
  newYear: NewYearSettings;
};

export async function getSeasonalSettings(): Promise<SeasonalSettings> {
  const rows = await db.query.settings.findMany({
    where: inArray(schema.settings.key, [
      FESTIVE_MODE_KEY,
      FESTIVE_MESSAGE_KEY,
      FESTIVE_SNOW_KEY,
      FESTIVE_DECOR_KEY,
      FESTIVE_SLEIGH_KEY,
      NEWYEAR_MODE_KEY,
      NEWYEAR_MESSAGE_KEY,
      NEWYEAR_COUNTDOWN_KEY,
      NEWYEAR_FIREWORKS_KEY,
      NEWYEAR_DECOR_KEY,
      NEWYEAR_CONFETTI_KEY,
    ]),
  });

  const value = (key: string) => rows.find((row) => row.key === key)?.value;
  // Absent means the default. The snow, both sets of trimmings, the
  // countdown, the fireworks and the confetti are all on; the sleigh is off,
  // because it is the one piece that costs a download; and both master
  // switches are off, so neither season appears until a shop asks for it.
  const flag = (key: string, fallback: boolean) => {
    const raw = value(key);
    return raw === undefined ? fallback : raw === "on";
  };
  const text = (key: string, fallback: string) => {
    const raw = value(key)?.trim();
    return raw ? raw : fallback;
  };

  return {
    festive: {
      mode: value(FESTIVE_MODE_KEY) === "on",
      message: text(FESTIVE_MESSAGE_KEY, DEFAULT_FESTIVE_MESSAGE),
      snow: flag(FESTIVE_SNOW_KEY, true),
      decorations: flag(FESTIVE_DECOR_KEY, true),
      sleigh: flag(FESTIVE_SLEIGH_KEY, false),
    },
    newYear: {
      mode: value(NEWYEAR_MODE_KEY) === "on",
      message: text(NEWYEAR_MESSAGE_KEY, DEFAULT_NEWYEAR_MESSAGE),
      countdown: flag(NEWYEAR_COUNTDOWN_KEY, true),
      fireworks: flag(NEWYEAR_FIREWORKS_KEY, true),
      decorations: flag(NEWYEAR_DECOR_KEY, true),
      confetti: flag(NEWYEAR_CONFETTI_KEY, true),
    },
  };
}

/**
 * Bank transfer details.
 *
 * Held as settings rather than in code so the account can be changed from the
 * admin panel — these are the digits a customer types into their banking app,
 * and a wrong one costs a sale and a refund.
 */
export type BankDetails = {
  enabled: boolean;
  accountName: string;
  accountNumber: string;
  bankName: string;
  branch: string;
};

async function readText(key: string): Promise<string> {
  const row = await db.query.settings.findFirst({
    where: eq(schema.settings.key, key),
  });
  return row?.value?.trim() ?? "";
}

export async function getBankDetails(): Promise<BankDetails> {
  const [enabled, accountName, accountNumber, bankName, branch] = await Promise.all([
    readFlag(BANK_TRANSFER_ENABLED_KEY, false),
    readText(BANK_ACCOUNT_NAME_KEY),
    readText(BANK_ACCOUNT_NUMBER_KEY),
    readText(BANK_NAME_KEY),
    readText(BANK_BRANCH_KEY),
  ]);

  return { enabled, accountName, accountNumber, bankName, branch };
}

/**
 * Offered only when it is switched on *and* the account is actually filled
 * in. Showing a customer a payment method with no account to pay into is
 * worse than not offering it.
 */
export function bankTransferUsable(details: BankDetails): boolean {
  return Boolean(
    details.enabled &&
      details.accountName &&
      details.accountNumber &&
      details.bankName
  );
}

export async function setBankDetails(details: BankDetails) {
  await writeValue(BANK_TRANSFER_ENABLED_KEY, details.enabled ? "on" : "off");
  await writeValue(BANK_ACCOUNT_NAME_KEY, details.accountName.trim().slice(0, 120));
  await writeValue(BANK_ACCOUNT_NUMBER_KEY, details.accountNumber.trim().slice(0, 40));
  await writeValue(BANK_NAME_KEY, details.bankName.trim().slice(0, 80));
  await writeValue(BANK_BRANCH_KEY, details.branch.trim().slice(0, 80));
}

export { calculatePayzyFee } from "@/lib/payzy-fee";
