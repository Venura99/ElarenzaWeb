/**
 * Payzy relay.
 *
 * Payzy restrict their API to Sri Lankan IP addresses and will not whitelist
 * Cloudflare's ranges, so the one server-to-server call the shop makes — the
 * POST that creates a checkout session — has to leave from a fixed address
 * they can add to their list. This is that address: a dumb pipe that runs on
 * a box with a static Sri Lankan IP and forwards one request to one host.
 *
 * What it deliberately does NOT do:
 *   - hold the Payzy shop key. The signature is computed in the Worker and
 *     arrives already in the body, so a compromise of this box exposes the
 *     customer details of in-flight checkouts but never the signing key.
 *   - forward anywhere the caller names. The target is chosen from a fixed
 *     two-entry table by a header, so this can never become an open relay.
 *   - log request bodies. They carry a customer's name, address, phone and
 *     email, and this box has no reason to keep any of it.
 *
 * Zero dependencies on purpose: it has to run on whatever small VPS is to
 * hand, and `npm install` is one more thing to go wrong on a machine that
 * stands between customers and paying.
 *
 * Run it behind TLS. The body is unencrypted PII.
 */

import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT || 8080);
const TOKEN = process.env.RELAY_TOKEN || "";

/** The only two hosts this will ever talk to. */
const TARGETS = {
  live: "https://api.payzy.lk/checkout/custom-checkout",
  sandbox: "https://api.payzypay.xyz/checkout/custom-checkout",
};

/** A checkout payload is about 1KB; this is a wide margin, not a tight fit. */
const MAX_BODY = 64 * 1024;
const UPSTREAM_TIMEOUT_MS = 20_000;

if (!TOKEN) {
  console.error("RELAY_TOKEN is not set. Refusing to start as an open relay.");
  process.exit(1);
}

/**
 * Compared this way rather than with === so the comparison takes the same
 * time whatever the guess, and a wrong length is rejected before the digest
 * rather than by it.
 */
function tokenMatches(presented) {
  const a = Buffer.from(presented);
  const b = Buffer.from(TOKEN);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let done = false;
    const chunks = [];
    req.on("data", (chunk) => {
      if (done) return;
      size += chunk.length;
      if (size > MAX_BODY) {
        // Stop reading but leave the socket alone, so the caller gets a 413
        // it can read rather than a connection reset it has to guess at.
        done = true;
        req.pause();
        reject(new Error("body too large"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!done) resolve(Buffer.concat(chunks));
    });
    req.on("error", reject);
  });
}

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

/** Cached: the address is what Payzy whitelist, so it should not be moving. */
let cachedEgress = null;
let cachedEgressAt = 0;

async function egressAddress() {
  const fresh = Date.now() - cachedEgressAt < 5 * 60 * 1000;
  if (cachedEgress && fresh) return cachedEgress;
  try {
    const res = await fetch("https://api.ipify.org?format=json", {
      signal: AbortSignal.timeout(5000),
    });
    const data = await res.json();
    cachedEgress = data.ip;
    cachedEgressAt = Date.now();
  } catch {
    cachedEgress = null;
  }
  return cachedEgress;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  // Unauthenticated on purpose: it reports the outbound address and nothing
  // else, which is the one fact Payzy need and the one you want to be able
  // to check from anywhere the moment card payments start failing.
  if (req.method === "GET" && url.pathname === "/healthz") {
    send(res, 200, { ok: true, egressIp: await egressAddress() });
    return;
  }

  if (url.pathname !== "/payzy/custom-checkout") {
    send(res, 404, { error: "not found" });
    return;
  }

  if (req.method !== "POST") {
    send(res, 405, { error: "method not allowed" });
    return;
  }

  const auth = req.headers.authorization || "";
  const presented = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!presented || !tokenMatches(presented)) {
    send(res, 401, { error: "unauthorized" });
    return;
  }

  const mode = req.headers["x-payzy-target"] === "sandbox" ? "sandbox" : "live";
  const target = TARGETS[mode];

  let body;
  try {
    body = await readBody(req);
  } catch {
    send(res, 413, { error: "body too large" });
    return;
  }

  try {
    const upstream = await fetch(target, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        // Carried through rather than invented here: Payzy's WAF challenges
        // requests without one, and their technical team have this exact
        // string on file.
        "user-agent": req.headers["user-agent"] || "StorefrontCheckout/1.0",
      },
      body,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const text = await upstream.text();

    // Status and body verbatim, so the Worker's existing error handling sees
    // exactly what it would have seen talking to Payzy directly and this box
    // never becomes a thing that has to be reasoned about separately.
    res.writeHead(upstream.status, {
      "content-type": upstream.headers.get("content-type") || "application/json",
      "content-length": Buffer.byteLength(text),
    });
    res.end(text);

    // Order id only. Enough to line a failure up against an order in the
    // admin panel without keeping the customer's details on this machine.
    let orderId = "?";
    try {
      orderId = JSON.parse(body.toString()).x_order_id || "?";
    } catch {
      /* body was not JSON; the upstream status is the interesting part */
    }
    console.log(
      `${new Date().toISOString()} ${mode} ${orderId} -> ${upstream.status}`
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`${new Date().toISOString()} ${mode} upstream failed: ${reason}`);
    send(res, 502, { error: "upstream request failed", reason });
  }
});

server.listen(PORT, () => {
  console.log(`payzy relay listening on :${PORT}`);
});
