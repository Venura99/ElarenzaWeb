"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { now } from "@/db/helpers";

const VALID_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "COMPLETED",
  "CANCELLED",
] as const;

/**
 * Confirms a payment that arrived outside the card gateway — a bank transfer,
 * or cash taken on delivery.
 *
 * Only the shop can do this, after looking at the slip or taking the money.
 * Nothing a customer uploads marks their own order paid.
 */
export async function markOrderPaidAction(orderId: string) {
  const order = await db.query.orders.findFirst({
    where: eq(schema.orders.id, orderId),
  });
  if (!order) throw new Error("Order not found.");
  if (order.paymentStatus === "PAID") return;

  await db
    .update(schema.orders)
    .set({
      paymentStatus: "PAID",
      paidAt: new Date(),
      // A paid order that is still sitting in PENDING is the commonest way
      // to lose track of one, so confirming payment advances it.
      status: order.status === "PENDING" ? "CONFIRMED" : order.status,
      updatedAt: now(),
    })
    .where(eq(schema.orders.id, orderId));

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath(`/order-confirmation/${order.orderNumber}`);
}

export async function updateOrderStatusAction(orderId: string, formData: FormData) {
  const status = String(formData.get("status") ?? "");
  if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    throw new Error("Invalid status.");
  }

  await db
    .update(schema.orders)
    .set({ status, updatedAt: now() })
    .where(eq(schema.orders.id, orderId));

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}
