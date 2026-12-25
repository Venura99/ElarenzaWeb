/**
 * Returns the stock still held by orders that were cancelled before
 * cancelling returned stock automatically.
 *
 *   node --env-file=.env scripts/restore-cancelled-stock.cjs turso
 *   node --env-file=.env scripts/restore-cancelled-stock.cjs turso --apply
 *
 * Without --apply it only reports what it would do.
 *
 * Placing an order has always decremented stock, but until now nothing ever
 * put it back, so every order cancelled before then is still counted as sold
 * and the shop reads as having fewer units than it does.
 *
 * Orders are picked by `stockRestoredAt IS NULL`, the same marker the app
 * sets when it returns stock, and the marker is written here too. That makes
 * this safe to run more than once: an order it has already credited is not
 * picked up again.
 *
 * Lines from before OrderItem.variantId are matched back to a variant by
 * product name and size label, and only when exactly one variant fits. Any
 * line that does not match is listed for you to adjust by hand rather than
 * credited to a guess.
 */
const { createClient } = require("@libsql/client");
const path = require("path");

const target = process.argv[2];
const apply = process.argv.includes("--apply");

if (target !== "turso" && target !== "local") {
  console.error("Usage: node --env-file=.env scripts/restore-cancelled-stock.cjs turso|local [--apply]");
  process.exit(1);
}
if (target === "turso" && !process.env.TURSO_DATABASE_URL) {
  console.error("TURSO_DATABASE_URL is not set. Run this from the project folder.");
  process.exit(1);
}

const client =
  target === "turso"
    ? createClient({
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      })
    : createClient({ url: "file:" + path.join(process.cwd(), "prisma", "dev.db") });

/** Mirrors variantLabel() in src/lib/format.ts. */
function label(type, sizeMl) {
  if (type === "BUNDLE") return sizeMl > 0 ? sizeMl + "ml each" : "Gift Set";
  return type === "DECANT" ? sizeMl + "ml Decant" : sizeMl + "ml Full Bottle";
}

(async () => {
  const info = await client.execute('PRAGMA table_info("Order")');
  if (!info.rows.map((r) => r.name).includes("stockRestoredAt")) {
    throw new Error(
      'the "stockRestoredAt" column is missing — run scripts/apply-schema.cjs first'
    );
  }
  const itemCols = (await client.execute('PRAGMA table_info("OrderItem")')).rows.map(
    (r) => r.name
  );
  const hasVariantId = itemCols.includes("variantId");

  const variants = await client.execute(
    `SELECT v.id, v.type, v.sizeMl, v.stock, p.name
       FROM ProductVariant v JOIN Product p ON p.id = v.productId`
  );
  const index = new Map();
  const stockNow = new Map();
  for (const v of variants.rows) {
    const key = v.name + "\u0000" + label(String(v.type), Number(v.sizeMl));
    index.set(key, (index.get(key) || []).concat(String(v.id)));
    stockNow.set(String(v.id), Number(v.stock));
  }

  const lines = await client.execute(
    `SELECT o.id orderId, o.orderNumber, i.productName, i.variantLabel, i.quantity
       ${hasVariantId ? ", i.variantId" : ""}
       FROM "Order" o JOIN OrderItem i ON i.orderId = o.id
      WHERE o.status = 'CANCELLED' AND o.stockRestoredAt IS NULL
      ORDER BY o.createdAt`
  );

  if (lines.rows.length === 0) {
    console.log("Nothing to do: every cancelled order has had its stock returned.");
    return;
  }

  const credit = new Map(); // variantId -> units
  const orderIds = new Set();
  const unresolved = [];

  for (const r of lines.rows) {
    orderIds.add(String(r.orderId));
    const direct = hasVariantId && r.variantId ? String(r.variantId) : null;
    const hits = direct ? [direct] : index.get(r.productName + "\u0000" + r.variantLabel) || [];
    if (hits.length === 1) {
      credit.set(hits[0], (credit.get(hits[0]) || 0) + Number(r.quantity));
    } else {
      unresolved.push(r);
    }
  }

  const nameOf = new Map();
  for (const v of variants.rows) {
    nameOf.set(String(v.id), v.name + " (" + label(String(v.type), Number(v.sizeMl)) + ")");
  }

  console.log(
    (apply ? "Returning" : "Would return") +
      " stock from " +
      orderIds.size +
      " cancelled order(s), " +
      lines.rows.length +
      " line(s):\n"
  );
  for (const [variantId, units] of [...credit].sort((a, b) =>
    String(nameOf.get(a[0])).localeCompare(String(nameOf.get(b[0])))
  )) {
    const before = stockNow.get(variantId);
    console.log(
      "  +" + String(units).padEnd(3) + nameOf.get(variantId) + "   " + before + " -> " + (before + units)
    );
  }

  if (unresolved.length > 0) {
    console.log("\nNOT credited — no single variant matches. Adjust these by hand:");
    for (const r of unresolved) {
      console.log(
        "  " + r.orderNumber + "  " + r.productName + " (" + r.variantLabel + ") x" + r.quantity
      );
    }
  }

  if (!apply) {
    console.log("\nDry run. Re-run with --apply to write these changes.");
    return;
  }

  const stamp = new Date().toISOString();
  const statements = [
    ...[...credit].map(([variantId, units]) => ({
      sql: "UPDATE ProductVariant SET stock = stock + ? WHERE id = ?",
      args: [units, variantId],
    })),
    // Marked even when some lines were unresolved: the order has been dealt
    // with as far as it can be automatically, and leaving it unmarked would
    // credit the resolvable lines again on the next run.
    ...[...orderIds].map((id) => ({
      sql: 'UPDATE "Order" SET stockRestoredAt = ? WHERE id = ?',
      args: [stamp, id],
    })),
  ];

  await client.batch(statements, "write");
  console.log("\nDone: " + credit.size + " variant(s) credited, " + orderIds.size + " order(s) marked.");
})().catch((e) => {
  console.error("FAILED: " + e.message);
  process.exit(1);
});
