// One command to move Paddle from sandbox to live.
//
// 1. In the LIVE Paddle dashboard (vendors.paddle.com) create:
//      - an API key        (Developer tools → Authentication → API keys)
//      - a client-side token (same page → Client-side tokens), starts with "live_"
// 2. Put them in digprog/site/.env.live (git-ignored), like this:
//      PADDLE_API_KEY=pdl_live_...
//      VITE_PADDLE_CLIENT_TOKEN=live_...
// 3. Run:  node scripts/go-live-paddle.mjs
//
// It creates the live products and prices, creates the live webhook, and writes
// .env.production with every variable the site needs (your other settings are copied
// from .env.local). Import .env.production into Vercel's Production environment and redeploy.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function parseEnv(path) {
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return out;
}

const liveFile = join(root, ".env.live");
if (!existsSync(liveFile)) {
  console.error("Missing .env.live. See the instructions at the top of scripts/go-live-paddle.mjs.");
  process.exit(1);
}
const live = parseEnv(liveFile);
if (!live.PADDLE_API_KEY?.startsWith("pdl_live_")) {
  console.error("PADDLE_API_KEY in .env.live must be a LIVE key (starts with pdl_live_).");
  process.exit(1);
}
if (!live.VITE_PADDLE_CLIENT_TOKEN?.startsWith("live_")) {
  console.error("VITE_PADDLE_CLIENT_TOKEN in .env.live must be a LIVE token (starts with live_).");
  process.exit(1);
}

const KEY = live.PADDLE_API_KEY;
const API = "https://api.paddle.com";
const DESTINATION = `${(live.SITE_URL || "https://www.digprog.com").replace(/\/+$/, "")}/api/paddle-webhook`;

// Products and prices (reuses what already exists, so re-running is safe).
console.log("Creating live products and prices...\n");
const prices = spawnSync(process.execPath, [join(root, "scripts/create-paddle-prices.mjs")], {
  env: { ...process.env, PADDLE_API_KEY: KEY },
  encoding: "utf8",
});
process.stdout.write(prices.stdout);
if (prices.status !== 0) {
  process.stderr.write(prices.stderr);
  process.exit(prices.status ?? 1);
}
const priceLines = prices.stdout.split("\n").filter((l) => /^VITE_PADDLE_PRICE_[A-Z_]+=pri_/.test(l));
if (priceLines.length !== 6) {
  console.error(`Expected 6 price IDs, got ${priceLines.length}.`);
  process.exit(1);
}

// Webhook: reuse an existing destination for the same URL, otherwise create one.
async function paddle(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Paddle ${method} ${path} failed (${res.status}) ${json?.error?.detail ?? ""}`);
  return json.data;
}

const existing = (await paddle("GET", "/notification-settings")).find((n) => n.destination === DESTINATION && n.active);
let webhookSecret = existing?.endpoint_secret_key;
if (existing) {
  console.log(`\nWebhook exists: ${existing.id}`);
} else {
  const created = await paddle("POST", "/notification-settings", {
    description: "DigProg site purchase webhook",
    type: "url",
    destination: DESTINATION,
    subscribed_events: ["transaction.completed", "adjustment.created", "adjustment.updated"],
    include_sensitive_fields: false,
  });
  webhookSecret = created.endpoint_secret_key;
  console.log(`\nWebhook created: ${created.id} -> ${DESTINATION}`);
}
if (!webhookSecret) {
  console.error("Paddle did not return a webhook secret. Copy it from the dashboard into PADDLE_WEBHOOK_SECRET.");
  process.exit(1);
}

// Build the production env file from the current settings, overriding the Paddle ones.
const base = existsSync(join(root, ".env.local")) ? parseEnv(join(root, ".env.local")) : {};
const out = {
  ...base,
  ...Object.fromEntries(priceLines.map((l) => l.split("="))),
  VITE_PADDLE_ENV: "production",
  VITE_PADDLE_CLIENT_TOKEN: live.VITE_PADDLE_CLIENT_TOKEN,
  PADDLE_API_KEY: KEY,
  PADDLE_WEBHOOK_SECRET: webhookSecret,
};
writeFileSync(
  join(root, ".env.production"),
  Object.entries(out).map(([k, v]) => `${k}=${v}`).join("\n") + "\n",
  { mode: 0o600 },
);
console.log("\nWrote .env.production (git-ignored). Next: import it into Vercel → Environment Variables → Production, then redeploy.");
