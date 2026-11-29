const { createClient } = require("@libsql/client");
const path = require("path");

const target = process.argv[2];
if (target !== "local" && target !== "turso") {
  console.error("usage: node migrate-bundles.cjs <local|turso>");
  process.exit(1);
}

const client =
  target === "turso"
    ? createClient({
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      })
    : createClient({ url: "file:" + path.join(process.cwd(), "prisma", "dev.db") });

const WANTED = [
  { table: "ProductVariant", column: "compareAtPrice", type: "REAL" },
  { table: "Product", column: "bundleIncludes", type: "TEXT" },
];

(async () => {
  console.log("target:", target);
  for (const { table, column, type } of WANTED) {
    const info = await client.execute("PRAGMA table_info(" + table + ")");
    const existing = info.rows.map((r) => r.name);
    if (existing.includes(column)) {
      console.log("  already present: " + table + "." + column);
      continue;
    }
    await client.execute(
      'ALTER TABLE "' + table + '" ADD COLUMN "' + column + '" ' + type
    );
    console.log("  added: " + table + "." + column + " " + type);
  }

  for (const { table } of WANTED) {
    const info = await client.execute("PRAGMA table_info(" + table + ")");
    console.log("  " + table + ":", info.rows.map((r) => r.name).join(", "));
  }
  const counts = await client.execute(
    'SELECT (SELECT COUNT(*) FROM "Product") AS products, (SELECT COUNT(*) FROM "ProductVariant") AS variants'
  );
  console.log("  rows:", JSON.stringify(counts.rows[0]));
})().catch((e) => {
  console.error("FAILED:", e.message);
  process.exit(1);
});
