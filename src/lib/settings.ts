import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

export const DELIVERY_FEE_KEY = "delivery_fee";
export const PAYZY_FEE_PERCENT_KEY = "payzy_fee_percent";
export const FESTIVE_MODE_KEY = "festive_mode";
export const FESTIVE_MESSAGE_KEY = "festive_message";

const DEFAULT_DELIVERY_FEE = 450;
const DEFAULT_PAYZY_FEE_PERCENT = 9;
const DEFAULT_FESTIVE_MESSAGE =
  "Islandwide delivery in time for Christmas — order early to be sure";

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
export async function getFestiveMode(): Promise<boolean> {
  const row = await db.query.settings.findFirst({
    where: eq(schema.settings.key, FESTIVE_MODE_KEY),
  });
  return row?.value === "on";
}

export async function setFestiveMode(enabled: boolean) {
  await writeValue(FESTIVE_MODE_KEY, enabled ? "on" : "off");
}

export async function getFestiveMessage(): Promise<string> {
  const row = await db.query.settings.findFirst({
    where: eq(schema.settings.key, FESTIVE_MESSAGE_KEY),
  });
  const value = row?.value?.trim();
  return value ? value : DEFAULT_FESTIVE_MESSAGE;
}

export async function setFestiveMessage(message: string) {
  await writeValue(FESTIVE_MESSAGE_KEY, message.trim().slice(0, 160));
}

/** Rounded to whole rupees because that is the unit Payzy is charged in. */
export function calculatePayzyFee(amount: number, percent: number): number {
  return Math.round((amount * percent) / 100);
}
