# Payzy relay

Payzy only accept API requests from Sri Lankan IP addresses they have
whitelisted. They have told us in writing that they will not whitelist
Cloudflare's ranges (AS 13335), and will not authenticate us by the HMAC
signature we already send instead of by IP.

The shop runs on Cloudflare Workers, which has no fixed outbound address —
each request leaves from whichever Cloudflare machine served it. So the one
server-to-server call the shop makes, the POST that creates a checkout
session, is forwarded through this small service instead. It runs on a box
with a static Sri Lankan IP, and that address is what Payzy whitelist.

Nothing else changes. The signature is still computed in the Worker, the
customer is still redirected to Payzy's own hosted page, and Payzy still
return the customer straight to elarenza.lk.

## What it is not

- **It does not hold the Payzy shop key.** The signature arrives already
  computed in the body. If this box is compromised, an attacker sees the
  customer details of checkouts in flight, but never the signing key.
- **It is not an open relay.** It forwards to one of two fixed URLs, chosen
  by a header, and refuses every request without the shared token.
- **It does not log request bodies.** They carry a customer's name, address,
  phone and email. Only the order id and the upstream status are written.

## What you need

A Linux box with:

- a **static** IP address allocated in Sri Lanka — this is the whole point,
  and a dynamic address from a home connection will stop working without
  warning the next time the lease changes
- Node.js 20 or newer
- a DNS name pointing at it, so the hop from Cloudflare can be HTTPS

A 1 vCPU / 1 GB VPS is more than enough; this process handles one small
request per card order.

## Setup

**1. Put the code on the box**

```sh
sudo useradd --system --home /opt/elarenza-payzy-relay --shell /usr/sbin/nologin payzyrelay
sudo mkdir -p /opt/elarenza-payzy-relay
sudo cp server.js package.json /opt/elarenza-payzy-relay/
sudo chown -R payzyrelay:payzyrelay /opt/elarenza-payzy-relay
```

**2. Generate a token and write the environment file**

```sh
openssl rand -base64 36
```

```sh
sudo tee /etc/elarenza-payzy-relay.env >/dev/null <<EOF
PORT=8080
RELAY_TOKEN=<the string you just generated>
EOF
sudo chmod 600 /etc/elarenza-payzy-relay.env
```

The service refuses to start without `RELAY_TOKEN`, rather than coming up as
an open relay to a payment gateway.

**3. Start it**

```sh
sudo cp elarenza-payzy-relay.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now elarenza-payzy-relay
```

**4. Put HTTPS in front of it**

The body is unencrypted PII, so this hop must not be plain HTTP. Install
Caddy and use `Caddyfile.example`, editing the hostname. Point the subdomain
at the box with a plain A record, **not** through Cloudflare's proxy — the
point of this machine is that Payzy see one fixed address.

**5. Give Payzy the address**

```sh
curl https://pay-relay.elarenza.lk/healthz
# {"ok":true,"egressIp":"203.0.113.42"}
```

Send that address to Payzy and wait for written confirmation that it is on
their whitelist. Do this before step 6, not after: the box should be proven
reachable and accepted before a customer card order is routed through it,
and there is deliberately no fallback to a direct call if it is not.

**6. Tell the shop to use it**

Set two Cloudflare secrets on the Worker (secrets, not plain variables):

```sh
npx wrangler secret put PAYZY_RELAY_URL     # https://pay-relay.elarenza.lk/payzy/custom-checkout
npx wrangler secret put PAYZY_RELAY_TOKEN   # the token from step 2
```

Leaving `PAYZY_RELAY_URL` unset makes the shop call Payzy directly, which is
what local development and the sandbox want.

## Checking it

```sh
# From anywhere — this is the address Payzy whitelist.
curl https://pay-relay.elarenza.lk/healthz

# Refuses an unauthenticated call.
curl -i -X POST https://pay-relay.elarenza.lk/payzy/custom-checkout

# Live traffic, one line per order.
journalctl -u elarenza-payzy-relay -f
```

If `egressIp` ever differs from what Payzy have on file, card payments are
about to stop. That is the first thing to check when they do.

## If this box goes down

Card payments stop. Cash on delivery and bank transfer are unaffected — they
never touch Payzy. The Worker does not fall back to calling Payzy directly,
because with the restriction in force a direct call fails anyway and the
fallback would only make the failure harder to read.
