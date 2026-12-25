import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { asVariantType, variantLabel } from "@/lib/format";

export type StockMove = { variantId: string; quantity: number };

export type StockPlan = {
  /** One entry per variant, with the quantities of repeated lines summed. */
  moves: StockMove[];
  /** Lines whose variant could not be identified. These need a manual fix. */
  unresolved: { productName: string; variantLabel: string; quantity: number }[];
};

/**
 * Works out how much stock each variant of an order accounts for.
 *
 * Orders placed from the point OrderItem.variantId existed say outright which
 * variant they sold. Older lines only kept the product name and the size
 * label that was shown to the customer, so those are matched back by
 * recomputing the label for every variant of a product of that name.
 *
 * A line is only matched when exactly one variant fits. Two variants that
 * would print the same label, or a product since renamed or deleted, leave
 * the line unresolved rather than guessing — putting stock back on the wrong
 * variant is worse than leaving a number to be corrected by hand, because
 * nothing afterwards would show it had happened.
 */
export async function planStockForOrder(orderId: string): Promise<StockPlan> {
  const lines = await db
    .select()
    .from(schema.orderItems)
    .where(eq(schema.orderItems.orderId, orderId));

  const byVariant = new Map<string, number>();
  const unresolved: StockPlan["unresolved"] = [];
  const needsLookup: typeof lines = [];

  for (const line of lines) {
    if (line.variantId) {
      byVariant.set(line.variantId, (byVariant.get(line.variantId) ?? 0) + line.quantity);
    } else {
      needsLookup.push(line);
    }
  }

  if (needsLookup.length > 0) {
    const names = [...new Set(needsLookup.map((l) => l.productName))];
    const candidates = await db
      .select({
        id: schema.productVariants.id,
        type: schema.productVariants.type,
        sizeMl: schema.productVariants.sizeMl,
        productName: schema.products.name,
      })
      .from(schema.productVariants)
      .innerJoin(schema.products, eq(schema.products.id, schema.productVariants.productId))
      .where(inArray(schema.products.name, names));

    const index = new Map<string, string[]>();
    for (const v of candidates) {
      const key = `${v.productName}\u0000${variantLabel(asVariantType(v.type), v.sizeMl)}`;
      index.set(key, [...(index.get(key) ?? []), v.id]);
    }

    for (const line of needsLookup) {
      const hits = index.get(`${line.productName}\u0000${line.variantLabel}`) ?? [];
      if (hits.length === 1) {
        byVariant.set(hits[0], (byVariant.get(hits[0]) ?? 0) + line.quantity);
      } else {
        unresolved.push({
          productName: line.productName,
          variantLabel: line.variantLabel,
          quantity: line.quantity,
        });
      }
    }
  }

  return {
    moves: [...byVariant].map(([variantId, quantity]) => ({ variantId, quantity })),
    unresolved,
  };
}
