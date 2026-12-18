// Creates the DigProg plans in Paddle: Basic, Pro, Pro Plus, each with a regular and a New Year
// one-time price. Safe to re-run: products and prices made by this script are found and reused.
// Sandbox or live is taken from the API key (pdl_sdbx_… or pdl_live_…).
//   node --env-file=.env.local scripts/create-paddle-prices.mjs
// Prints the VITE_PADDLE_PRICE_* lines to put in Vercel and .env.local.

const CATALOG = "digprog-2027";
const PLANS = [
  { key: "basic", env: "BASIC", name: "DigProg Basic", regular: 6900, newYear: 4900,
    description: "Course videos, starter study notes, and read-only community access." },
  { key: "pro", env: "PRO", name: "DigProg Pro", regular: 14900, newYear: 10400,
    description: "The full self-serve path: all videos, launch roadmap, quizzes, and the PDF study guide." },
  { key: "pro-plus", env: "PRO_PLUS", name: "DigProg Pro Plus", regular: 37900, newYear: 26500,
    description: "Everything in Pro plus onboarding that turns your idea into daily assigned launch tasks." },
];

const KEY = process.env.PADDLE_API_KEY;
if (!KEY) {
  console.error("PADDLE_API_KEY is not set. Run with: node --env-file=<file with the key> scripts/create-paddle-prices.mjs");
  process.exit(1);
}
const LIVE = KEY.startsWith("pdl_live_") || (!KEY.startsWith("pdl_sdbx_") && /^(live|production)$/i.test(process.env.PADDLE_ENV || ""));
const BASE = LIVE ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";

async function paddle(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = json?.error ? `${json.error.code}: ${json.error.detail}` : res.statusText;
    throw new Error(`Paddle ${method} ${path.split("?")[0]} failed (${res.status}) ${detail}`);
  }
  return json;
}

async function listAll(path) {
  const items = [];
  let next = `${path}${path.includes("?") ? "&" : "?"}per_page=200`;
  while (next) {
    const json = await paddle("GET", next);
    items.push(...json.data);
    const url = json.meta?.pagination?.has_more ? json.meta.pagination.next : null;
    next = url ? url.replace(BASE, "") : null;
  }
  return items;
}

const dollars = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

console.log(`Paddle ${LIVE ? "LIVE (real money)" : "sandbox (test)"} → ${BASE}\n`);

const products = await listAll("/products?status=active");
const lines = [];

for (const plan of PLANS) {
  let product = products.find((p) => p.custom_data?.catalog === CATALOG && p.custom_data?.digprog_plan === plan.key);
  if (product) {
    console.log(`${plan.name}: product exists ${product.id}`);
  } else {
    product = (
      await paddle("POST", "/products", {
        name: plan.name,
        description: plan.description,
        tax_category: "standard",
        custom_data: { catalog: CATALOG, digprog_plan: plan.key },
      })
    ).data;
    console.log(`${plan.name}: created product ${product.id}`);
  }

  const prices = await listAll(`/prices?product_id=${product.id}&status=active`);
  for (const [kind, cents, label, suffix] of [
    ["regular", plan.regular, "Regular price", ""],
    ["new_year", plan.newYear, "New Year sale", "_NY"],
  ]) {
    let price = prices.find((p) => p.custom_data?.digprog_price === kind);
    if (price && price.unit_price?.amount !== String(cents)) {
      throw new Error(`${plan.name} ${label} exists with a different amount (${price.id}). Archive it in Paddle and re-run.`);
    }
    if (price) {
      console.log(`  ${label} ${dollars(cents)}: exists ${price.id}`);
    } else {
      price = (
        await paddle("POST", "/prices", {
          product_id: product.id,
          name: label,
          description: `${plan.name} · ${label} · one-time ${dollars(cents)}`,
          unit_price: { amount: String(cents), currency_code: "USD" },
          tax_mode: "account_setting",
          quantity: { minimum: 1, maximum: 1 },
          custom_data: { catalog: CATALOG, digprog_plan: plan.key, digprog_price: kind },
        })
      ).data;
      console.log(`  ${label} ${dollars(cents)}: created ${price.id}`);
    }
    lines.push(`VITE_PADDLE_PRICE_${plan.env}${suffix}=${price.id}`);
  }
}

console.log(`\nPut these in Vercel (${LIVE ? "Production" : "Preview / sandbox"}) and .env.local:\n`);
console.log(`VITE_PADDLE_ENV=${LIVE ? "production" : "sandbox"}`);
for (const line of lines) console.log(line);
