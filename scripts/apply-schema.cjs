/**
 * Applies every additive column this codebase expects, to the local file or
 * to the hosted Turso database.
 *
 *   node --env-file=.env scripts/apply-schema.cjs local
 *   node --env-file=.env scripts/apply-schema.cjs turso
 *
 * Every entry is a nullable column or one with a default, so running this is
 * always safe: existing rows are untouched, and code deployed before the
 * column existed keeps working because it never selects it. The script checks
 * each column first, so it can be run as many times as you like.
 *
 * Prisma cannot reach Turso (its DATABASE_URL is always the local file), which
 * is why the hosted database is migrated with this instead of prisma migrate.
 */
const { createClient } = require("@libsql/client");
const path = require("path");

const COLUMNS = [
  // Gift sets and bundles.
  { table: "ProductVariant", column: "compareAtPrice", type: "REAL" },
  { table: "Product", column: "bundleIncludes", type: "TEXT" },

  // Offer rules: an end date, and whether cash on delivery is offered.
  { table: "Product", column: "availableUntil", type: "TEXT" },
  { table: "Product", column: "codAllowed", type: "INTEGER NOT NULL DEFAULT 1" },
  { table: "Product", column: "giftOptions", type: "TEXT" },

  // Bank transfer: the receipt the customer uploads.
  { table: "Order", column: "receiptUrl", type: "TEXT" },
  { table: "Order", column: "receiptPublicId", type: "TEXT" },
  { table: "Order", column: "receiptUploadedAt", type: "TEXT" },

  // Which free gift the customer chose for a bundle line.
  { table: "OrderItem", column: "giftChoice", type: "TEXT" },
  // Which variant the line was, so ELARENZA Manager matches it exactly
  // instead of by product name and size label. Must be added before the
  // checkout code that writes it is deployed.
  { table: "OrderItem", column: "variantId", type: "TEXT" },
  // Marks that a cancellation already put the order's stock back, so it
  // cannot be returned twice.
  { table: "Order", column: "stockRestoredAt", type: "TEXT" },

  // Per-product Christmas / seasonal discount.
  { table: "Product", column: "discountPercent", type: "INTEGER NOT NULL DEFAULT 0" },
  { table: "Product", column: "discountUntil", type: "TEXT" },
  // Which sizes that discount reaches.
  { table: "ProductVariant", column: "discountApplies", type: "INTEGER NOT NULL DEFAULT 1" },
];

const target = process.argv[2];
if (target !== "local" && target !== "turso") {
  console.error("usage: node scripts/apply-schema.cjs <local|turso>");
  process.exit(1);
}

if (target === "turso" && !process.env.TURSO_DATABASE_URL) {
  console.error(
    "TURSO_DATABASE_URL is not set. Run this from the project folder with:\n" +
      "  node --env-file=.env scripts/apply-schema.cjs turso"
  );
  process.exit(1);
}

const client =
  target === "turso"
    ? createClient({
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      })
    : createClient({ url: "file:" + path.join(process.cwd(), "prisma", "dev.db") });

(async () => {
  console.log("target: " + target);
  let added = 0;

  for (const { table, column, type } of COLUMNS) {
    // Quoted because "Order" is a reserved word in SQL.
    const info = await client.execute('PRAGMA table_info("' + table + '")');
    if (info.rows.length === 0) {
      throw new Error('table "' + table + '" does not exist in this database');
    }
    if (info.rows.map((r) => r.name).includes(column)) {
      console.log("  present : " + table + "." + column);
      continue;
    }
    await client.execute(
      'ALTER TABLE "' + table + '" ADD COLUMN "' + column + '" ' + type
    );
    console.log("  ADDED   : " + table + "." + column + " " + type);
    added += 1;
  }

  console.log(added === 0 ? "\nalready up to date" : "\n" + added + " column(s) added");
})().catch((e) => {
  console.error("FAILED: " + e.message);
  process.exit(1);
});
