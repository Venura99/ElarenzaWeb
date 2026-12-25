"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { now } from "@/db/helpers";
import { planStockForOrder } from "@/lib/stock";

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

/**
 * Moves an order through its statuses, putting stock back when it is
 * cancelled and taking it again if the cancellation is undone.
 *
 * Placing an order decrements stock, so a cancelled order would otherwise
 * hold its units for ever and the shop would read as having less than it has.
 *
 * Whether stock is currently returned is tracked by stockRestoredAt rather
 * than inferred from the status, for two reasons. Saving the same status
 * twice must not return the same units twice. And orders cancelled before
 * any of this existed never had their stock returned, so they have no marker,
 * and re-opening one correctly takes nothing back.
 */
export async function updateOrderStatusAction(orderId: string, formData: FormData) {
  const status = String(formData.get("status") ?? "");
  if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    throw new Error("Invalid status.");
  }

  const order = await db.query.orders.findFirst({
    where: eq(schema.orders.id, orderId),
  });
  if (!order) throw new Error("Order not found.");

  const cancelling = status === "CANCELLED" && !order.stockRestoredAt;
  const reopening = status !== "CANCELLED" && Boolean(order.stockRestoredAt);

  let moves: { variantId: string; quantity: number }[] = [];
  if (cancelling || reopening) {
    const plan = await planStockForOrder(orderId);
    moves = plan.moves;
    for (const line of plan.unresolved) {
      // Rare, and only on orders predating OrderItem.variantId: the product
      // was renamed or removed, so there is nothing certain to credit.
      console.warn(
        `Order ${order.orderNumber}: could not match ${line.quantity} x ` +
          `${line.productName} (${line.variantLabel}) to a variant; ` +
          `adjust that stock by hand.`
      );
    }
  }

  const timestamp = now();
  // Cancelling gives units back, re-opening takes them again.
  const direction = cancelling ? 1 : -1;

  // One batch, so the status and the stock it implies cannot land apart.
  await db.batch([
    db
      .update(schema.orders)
      .set({
        status,
        updatedAt: timestamp,
        ...(cancelling ? { stockRestoredAt: timestamp } : {}),
        ...(reopening ? { stockRestoredAt: null } : {}),
      })
      .where(eq(schema.orders.id, orderId)),
    ...moves.map((move) =>
      db
        .update(schema.productVariants)
        .set({
          stock: sql`${schema.productVariants.stock} + ${direction * move.quantity}`,
        })
        .where(eq(schema.productVariants.id, move.variantId))
    ),
  ] as const);

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin");
  revalidatePath("/shop");
}
