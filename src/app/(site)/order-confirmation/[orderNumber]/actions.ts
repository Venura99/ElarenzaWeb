"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { now } from "@/db/helpers";
import { saveUploadedImages, deleteStoredImage } from "@/lib/image-storage";

export type ReceiptUploadResult =
  | { success: true; receiptUrl: string }
  | { success: false; error: string };

// A phone photo of a bank slip is well under this. The limit exists so a
// public endpoint cannot be used to push large files into our storage.
const MAX_BYTES = 6 * 1024 * 1024;

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/**
 * Attaches a bank transfer receipt to an order.
 *
 * This is reachable without logging in, because the customer who just placed
 * the order has no account. What guards it:
 *
 *   - the order number has to be known, and it is only ever shown to the
 *     person who placed that order
 *   - an order that is already marked paid takes no further uploads
 *   - size and type are checked here, and Cloudinary is asked for
 *     resource_type "image", which rejects anything that is not really an
 *     image whatever the browser claimed
 *
 * It deliberately does not confirm payment. Only the shop marks an order
 * paid, after looking at the slip.
 */
export async function uploadReceiptAction(
  orderNumber: string,
  formData: FormData
): Promise<ReceiptUploadResult> {
  const file = formData.get("receipt");

  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Choose a photo or screenshot of your transfer slip." };
  }

  if (file.size > MAX_BYTES) {
    return { success: false, error: "That image is larger than 6MB. Please upload a smaller photo." };
  }

  if (file.type && !ALLOWED_TYPES.includes(file.type)) {
    return { success: false, error: "Please upload an image — a photo or screenshot of the slip." };
  }

  const order = await db.query.orders.findFirst({
    where: eq(schema.orders.orderNumber, orderNumber),
  });

  if (!order) {
    return { success: false, error: "We couldn't find that order." };
  }

  if (order.paymentStatus === "PAID") {
    return { success: false, error: "This order is already marked as paid — no receipt needed." };
  }

  let stored;
  try {
    [stored] = await saveUploadedImages([file], { folder: "elarenza/receipts" });
  } catch (e) {
    console.error("[receipt] upload failed", orderNumber, e);
    return { success: false, error: "The upload failed. Please try again, or send the slip to us on WhatsApp." };
  }

  if (!stored) {
    return { success: false, error: "The upload failed. Please try again." };
  }

  // Replacing an earlier attempt: the old slip is removed so a customer who
  // uploaded the wrong photo does not leave it sitting in our storage.
  const previous =
    order.receiptUrl && order.receiptUrl !== stored.url
      ? { url: order.receiptUrl, publicId: order.receiptPublicId }
      : null;

  await db
    .update(schema.orders)
    .set({
      receiptUrl: stored.url,
      receiptPublicId: stored.publicId,
      receiptUploadedAt: new Date().toISOString(),
      updatedAt: now(),
    })
    .where(eq(schema.orders.id, order.id));

  if (previous) {
    await deleteStoredImage(previous).catch(() => {});
  }

  revalidatePath(`/order-confirmation/${orderNumber}`);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${order.id}`);

  return { success: true, receiptUrl: stored.url };
}
