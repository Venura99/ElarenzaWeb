"use server";

import { revalidatePath } from "next/cache";
import {
  setBankDetails,
  setDeliveryFee,
  setFestiveDecor,
  setFestiveMessage,
  setFestiveMode,
  setFestiveSleigh,
  setFestiveSnow,
  setNewYearConfetti,
  setNewYearCountdown,
  setNewYearDecor,
  setNewYearFireworks,
  setNewYearMessage,
  setNewYearMode,
  setPayzyFeePercent,
} from "@/lib/settings";

export type SettingsState = { error: string | null; saved: boolean };

export async function updateBankDetailsAction(
  _prevState: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const enabled = formData.get("bankTransferEnabled") === "on";
  const accountName = String(formData.get("accountName") ?? "").trim();
  const accountNumber = String(formData.get("accountNumber") ?? "").trim();
  const bankName = String(formData.get("bankName") ?? "").trim();
  const branch = String(formData.get("branch") ?? "").trim();

  // Only checked when the method is being switched on: the details can be
  // cleared out while it is off without the form fighting you.
  if (enabled && (!accountName || !accountNumber || !bankName)) {
    return {
      error:
        "Fill in the account name, account number and bank before switching bank transfer on.",
      saved: false,
    };
  }

  if (accountNumber && !/^[0-9 -]+$/.test(accountNumber)) {
    return {
      error: "The account number should contain only digits, spaces or dashes.",
      saved: false,
    };
  }

  await setBankDetails({ enabled, accountName, accountNumber, bankName, branch });

  revalidatePath("/admin/settings");
  revalidatePath("/checkout");

  return { error: null, saved: true };
}

export async function updateDeliveryFeeAction(
  _prevState: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const raw = String(formData.get("deliveryFee") ?? "").trim();
  const amount = Number(raw);

  if (raw === "" || !Number.isFinite(amount)) {
    return { error: "Enter the delivery charge as a number.", saved: false };
  }

  if (amount < 0) {
    return { error: "Delivery charge cannot be negative.", saved: false };
  }

  if (amount > 100000) {
    return { error: "That delivery charge looks too high — please check it.", saved: false };
  }

  await setDeliveryFee(amount);

  revalidatePath("/admin/settings");
  revalidatePath("/checkout");
  revalidatePath("/cart");

  return { error: null, saved: true };
}

export async function updatePayzyFeeAction(
  _prevState: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const raw = String(formData.get("payzyFeePercent") ?? "").trim();
  const percent = Number(raw);

  if (raw === "" || !Number.isFinite(percent)) {
    return { error: "Enter the fee as a percentage.", saved: false };
  }

  // 100% has no solution: the amount that nets the bill after a 100% cut is
  // infinite. Anything at or above it is a typo, not a rate.
  if (percent < 0 || percent >= 100) {
    return { error: "The fee must be between 0 and 99 percent.", saved: false };
  }

  await setPayzyFeePercent(percent);

  revalidatePath("/admin/settings");
  revalidatePath("/checkout");

  return { error: null, saved: true };
}

export async function updateFestiveModeAction(
  _prevState: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const enabled = formData.get("festiveMode") === "on";
  const message = String(formData.get("festiveMessage") ?? "").trim();

  if (enabled && !message) {
    return {
      error: "Add a message for the notice bar, or switch the styling off.",
      saved: false,
    };
  }

  await setFestiveMode(enabled);
  await setFestiveSnow(formData.get("festiveSnow") === "on");
  await setFestiveDecor(formData.get("festiveDecor") === "on");
  await setFestiveSleigh(formData.get("festiveSleigh") === "on");
  if (message) await setFestiveMessage(message);

  // The flag is read in the site layout, so every storefront page is affected.
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");

  return { error: null, saved: true };
}

export async function updateNewYearModeAction(
  _prevState: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const enabled = formData.get("newYearMode") === "on";
  const message = String(formData.get("newYearMessage") ?? "").trim();

  if (enabled && !message) {
    return {
      error: "Add a message for the notice bar, or switch New Year styling off.",
      saved: false,
    };
  }

  await setNewYearMode(enabled);
  await setNewYearCountdown(formData.get("newYearCountdown") === "on");
  await setNewYearFireworks(formData.get("newYearFireworks") === "on");
  await setNewYearDecor(formData.get("newYearDecor") === "on");
  await setNewYearConfetti(formData.get("newYearConfetti") === "on");
  if (message) await setNewYearMessage(message);

  // Same as the Christmas flags: read in the site layout, so the whole
  // storefront is affected rather than one page.
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");

  return { error: null, saved: true };
}
