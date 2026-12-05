import path from "path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

type Database = ReturnType<typeof drizzle<typeof schema>>;

/**
 * A fresh client per use, deliberately not cached.
 *
 * This used to hold the client in a module-level variable. On Cloudflare
 * Workers, module scope is per *isolate*, not per request, and one isolate
 * serves many requests — so the libsql client, and the connection inside it,
 * outlived the request that created it.
 *
 * Workers does not allow that. An I/O object belongs to the request that
 * created it, and reaching it from a later request makes the runtime cancel
 * that request: "your Worker's code had hung and would never generate a
 * response". The first request on a fresh isolate worked and later ones on
 * the same isolate died after about ten milliseconds — which is why the site
 * failed intermittently, only on pages that read the database, and more
 * often as traffic kept isolates warm.
 *
 * Building one here costs an object allocation and no I/O: createClient only
 * stores configuration, and the request happens on execute. So this is cheap,
 * and it is the only shape that is correct on Workers.
 */
function getDb(): Database {
  const localDbPath = path.join(process.cwd(), "prisma", "dev.db");
  const client = createClient({
    url: process.env.TURSO_DATABASE_URL || `file:${localDbPath}`,
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  });

  return drizzle(client, { schema });
}

// Built on use rather than at import time. On Cloudflare Workers the
// environment is only populated once a request is being handled, so reading
// process.env at module scope yields undefined and the connection silently
// falls back to the local dev file.
export const db = new Proxy({} as Database, {
  get(_target, prop, receiver) {
    return Reflect.get(getDb(), prop, receiver);
  },
});

export { schema };
