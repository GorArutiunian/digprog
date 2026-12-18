// Offline tests for accounts, purchases, and the video gate. No database, email, Paddle, or storage needed.
//   node scripts/test-gate.mjs
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { bestPlan } from "../api/_lib/accounts.js";
import { createAuthHandler } from "../api/_lib/authHandler.js";
import { createMediaHandler } from "../api/_lib/mediaHandler.js";
import { planForPrice, readRawBody, verifyPaddleSignature } from "../api/_lib/paddle.js";
import { hashPassword, verifyPassword } from "../api/_lib/passwords.js";
import { SESSION_COOKIE, readToken, signToken } from "../api/_lib/session.js";
import { createWebhookHandler } from "../api/_lib/webhookHandler.js";

const SECRET = "x".repeat(40);
const WEBHOOK_SECRET = "pdl_ntfset_test_secret";
const PRICES = {
  VITE_PADDLE_PRICE_BASIC: "pri_basic",
  VITE_PADDLE_PRICE_BASIC_NY: "pri_basic_ny",
  VITE_PADDLE_PRICE_PRO: "pri_pro",
  VITE_PADDLE_PRICE_PRO_NY: "pri_pro_ny",
  VITE_PADDLE_PRICE_PRO_PLUS: "pri_plus",
  VITE_PADDLE_PRICE_PRO_PLUS_NY: "pri_plus_ny",
};
let clock = Date.parse("2026-12-18T12:00:00Z");

/** In-memory stand-in for api/_lib/accounts.js. */
function memoryAccounts() {
  const users = [];
  const purchases = [];
  const attempts = [];
  const pending = new Map();
  const comps = new Set();
  return {
    users,
    purchases,
    pending,
    comps,
    async savePendingSignup({ email, name, passwordHash, codeHash, expiresAt }) {
      pending.set(email, { email, name, password_hash: passwordHash, code_hash: codeHash, attempts: 0, expiresAt });
    },
    async findPendingSignup(email) {
      return pending.has(email) ? { ...pending.get(email) } : null;
    },
    async updatePendingCode(email, codeHash, expiresAt) {
      Object.assign(pending.get(email), { code_hash: codeHash, attempts: 0, expiresAt });
    },
    async countPendingFailure(email) {
      pending.get(email).attempts += 1;
    },
    async deletePendingSignup(email) {
      pending.delete(email);
    },
    async findUser(email) {
      return users.find((u) => u.email === email) ?? null;
    },
    async findUserById(id) {
      return users.find((u) => String(u.id) === String(id)) ?? null;
    },
    async createUser({ email, name, passwordHash }) {
      if (users.some((u) => u.email === email)) return null;
      const user = { id: users.length + 1, email, name, password_hash: passwordHash };
      users.push(user);
      return { ...user };
    },
    async updatePassword(id, passwordHash) {
      users.find((u) => u.id === id).password_hash = passwordHash;
    },
    async recordAttempt(email, kind) {
      attempts.push({ email, kind, at: clock });
    },
    async countAttempts(email, kind, minutes) {
      return attempts.filter((a) => a.email === email && a.kind === kind && a.at > clock - minutes * 60_000).length;
    },
    async entitlement(email) {
      const user = users.find((u) => u.email === email);
      const plans = purchases.filter((p) => p.userId === user?.id && p.status === "completed").map((p) => p.plan);
      if (comps.has(email)) plans.push("pro");
      return { member: plans.length > 0, plan: bestPlan(plans) };
    },
    async recordPurchase(purchase) {
      if (purchases.some((p) => p.transactionId === purchase.transactionId)) return;
      purchases.push({ ...purchase, status: "completed" });
    },
    async markRefunded(transactionId) {
      const p = purchases.find((x) => x.transactionId === transactionId);
      if (p) p.status = "refunded";
    },
  };
}

const accounts = memoryAccounts();
const sent = [];
const codes = [];
let codeEmailFails = false;
const auth = createAuthHandler({
  secret: () => SECRET,
  accounts,
  hashPassword,
  verifyPassword,
  sendResetEmail: async (mail) => sent.push(mail),
  sendSignupCode: async (mail) => {
    if (codeEmailFails) throw new Error("Resend down");
    codes.push(mail);
  },
  now: () => clock,
});
const lastCode = (email) => codes.filter((c) => c.to === email).at(-1)?.code;
const media = createMediaHandler({
  secret: () => SECRET,
  accounts,
  now: () => clock,
  presign: async (key) => `https://signed.test/${key}?sig=abc`,
  readText: async (key) => (key.endsWith("L404/captions.vtt") ? null : "WEBVTT\n"),
});
let emailLookups = {};
const webhook = createWebhookHandler({
  secret: () => WEBHOOK_SECRET,
  accounts,
  planForPrice: (id) => planForPrice(id, PRICES),
  customerEmail: async (id) => emailLookups[id] ?? null,
  readRawBody,
  now: () => clock,
});

function call(handler, { method = "GET", query = {}, body, cookie, headers = {} } = {}) {
  return new Promise((resolve) => {
    const out = {};
    const res = {
      statusCode: 200,
      setHeader: (k, v) => (out[k.toLowerCase()] = v),
      end: (data) => resolve({ status: res.statusCode, headers: out, json: data ? JSON.parse(data) : null }),
    };
    handler({ method, query, body, headers: { host: "example.test", cookie, ...headers } }, res);
  });
}
const cookieFrom = (r) => r.headers["set-cookie"].split(";")[0];

function paddleEvent(event, { tsOffset = 0, secret = WEBHOOK_SECRET } = {}) {
  const raw = JSON.stringify(event);
  const ts = Math.floor(clock / 1000) + tsOffset;
  const h1 = createHmac("sha256", secret).update(`${ts}:${raw}`).digest("hex");
  return { method: "POST", body: raw, headers: { "paddle-signature": `ts=${ts};h1=${h1}` } };
}
const completed = (id, priceId, customData, customerId = "ctm_1") => ({
  event_type: "transaction.completed",
  data: {
    id,
    customer_id: customerId,
    custom_data: customData,
    currency_code: "USD",
    items: [{ price: { id: priceId }, quantity: 1 }],
    details: { totals: { total: "10400" } },
  },
});

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`ok  ${name}`);
}

await test("tokens round-trip, carry extra data, expire, and reject tampering or the wrong type", async () => {
  const token = signToken("session", "a@b.co", 60, SECRET, clock, { pf: "abc" });
  assert.equal(readToken(token, "session", SECRET, clock).e, "a@b.co");
  assert.equal(readToken(token, "session", SECRET, clock).pf, "abc");
  assert.equal(readToken(token, "session", SECRET, clock + 61_000), null, "expired");
  assert.equal(readToken(token, "reset", SECRET, clock), null, "wrong type");
  assert.equal(readToken(token, "session", "y".repeat(40), clock), null, "wrong secret");
  const [payload, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ t: "session", e: "evil@x.co", exp: 9e9 })).toString("base64url");
  assert.equal(readToken(`${forged}.${sig}`, "session", SECRET, clock), null, "forged payload");
  assert.equal(readToken(`${payload}.`, "session", SECRET, clock), null);
  assert.equal(readToken("garbage", "session", SECRET, clock), null);
  assert.equal(readToken(undefined, "session", SECRET, clock), null);
});

await test("passwords: hashes are salted and only the right password matches", async () => {
  const a = await hashPassword("correct horse");
  const b = await hashPassword("correct horse");
  assert.notEqual(a, b);
  assert.ok(await verifyPassword("correct horse", a));
  assert.ok(!(await verifyPassword("wrong horse", a)));
  assert.ok(!(await verifyPassword("anything", null)), "no account never matches");
});

await test("signup: validates email and password length", async () => {
  let r = await call(auth, { method: "POST", query: { action: "signup" }, body: { email: "nope", password: "longenough" } });
  assert.equal(r.status, 400);
  r = await call(auth, { method: "POST", query: { action: "signup" }, body: { email: "a@b.co", password: "short" } });
  assert.equal(r.status, 400);
  assert.match(r.json.error, /8 characters/);
  assert.equal(accounts.users.length, 0);
});

const confirm = (email, code) => call(auth, { method: "POST", query: { action: "confirm" }, body: { email, code } });

await test("signup: emails a 6-digit code and creates no account until it is entered", async () => {
  const r = await call(auth, {
    method: "POST",
    query: { action: "signup" },
    body: { name: " Ana ", email: " Student@Example.com ", password: "first-password" },
  });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { ok: true, pending: true, email: "student@example.com" });
  assert.equal(r.headers["set-cookie"], undefined, "no session before the code");
  assert.equal(accounts.users.length, 0);
  assert.match(lastCode("student@example.com"), /^\d{6}$/);
  assert.ok(!accounts.pending.get("student@example.com").code_hash.includes(lastCode("student@example.com")));
});

await test("confirm: wrong codes are refused, and 5 wrong tries need a new code", async () => {
  const good = lastCode("student@example.com");
  const wrong = good === "000000" ? "111111" : "000000";
  let r = await confirm("student@example.com", "12");
  assert.equal(r.status, 400);
  for (let i = 0; i < 5; i += 1) {
    r = await confirm("student@example.com", wrong);
    assert.equal(r.status, 400);
  }
  r = await confirm("student@example.com", good);
  assert.equal(r.status, 429, "even the right code is blocked after 5 misses");
  assert.equal(r.json.code, "resend");
  assert.equal(accounts.users.length, 0);
});

await test("resend: a fresh code works; the old one does not; codes expire after 15 minutes", async () => {
  const old = lastCode("student@example.com");
  let r = await call(auth, { method: "POST", query: { action: "resend" }, body: { email: "student@example.com" } });
  assert.equal(r.status, 200);
  const fresh = lastCode("student@example.com");
  if (fresh !== old) assert.equal((await confirm("student@example.com", old)).status, 400);
  clock += 16 * 60_000;
  r = await confirm("student@example.com", fresh);
  assert.equal(r.status, 400);
  assert.equal(r.json.code, "resend");
  clock -= 16 * 60_000;
  r = await call(auth, { method: "POST", query: { action: "resend" }, body: { email: "nobody@example.com" } });
  assert.equal(r.json.code, "restart");
});

let session;
await test("confirm: the right code creates the account, signs in, and stores no plain password", async () => {
  await call(auth, { method: "POST", query: { action: "resend" }, body: { email: "student@example.com" } });
  const r = await confirm("student@example.com", ` ${lastCode("student@example.com")} `);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.user, { id: "1", email: "student@example.com", name: "Ana", member: false, plan: null });
  assert.match(r.headers["set-cookie"], new RegExp(`^${SESSION_COOKIE}=.+HttpOnly.+SameSite=Lax.+Secure`));
  assert.ok(!accounts.users[0].password_hash.includes("first-password"));
  assert.equal(accounts.pending.size, 0);
  assert.equal((await confirm("student@example.com", lastCode("student@example.com"))).status, 400, "code is single-use");
  session = cookieFrom(r);
});

await test("signup: the same email cannot register twice", async () => {
  const r = await call(auth, { method: "POST", query: { action: "signup" }, body: { email: "student@example.com", password: "another-one" } });
  assert.equal(r.status, 409);
  assert.equal(r.json.code, "exists");
});

await test("signup: at most 5 codes an hour per email, and a failed email is reported", async () => {
  codeEmailFails = true;
  let r = await call(auth, { method: "POST", query: { action: "signup" }, body: { email: "flaky@example.com", password: "flaky-pass-1" } });
  assert.equal(r.status, 502);
  codeEmailFails = false;
  for (let i = 0; i < 4; i += 1) {
    await call(auth, { method: "POST", query: { action: "resend" }, body: { email: "flaky@example.com" } });
  }
  r = await call(auth, { method: "POST", query: { action: "resend" }, body: { email: "flaky@example.com" } });
  assert.equal(r.status, 429);
});

await test("session: signed in without a purchase means no membership", async () => {
  let r = await call(auth, { query: { action: "session" }, cookie: session });
  assert.equal(r.json.signedIn, true);
  assert.equal(r.json.user.member, false);
  r = await call(auth, { query: { action: "session" } });
  assert.deepEqual(r.json, { signedIn: false });
  const madeUp = `${SESSION_COOKIE}=${signToken("session", "student@example.com", 600, SECRET, clock)}`;
  r = await call(auth, { query: { action: "session" }, cookie: madeUp });
  assert.deepEqual(r.json, { signedIn: false }, "a token without the password fingerprint is refused");
});

await test("login: wrong password and unknown email get the same answer", async () => {
  const wrong = await call(auth, { method: "POST", query: { action: "login" }, body: { email: "student@example.com", password: "nope-nope" } });
  const unknown = await call(auth, { method: "POST", query: { action: "login" }, body: { email: "ghost@example.com", password: "nope-nope" } });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.json, unknown.json);
  const ok = await call(auth, { method: "POST", query: { action: "login" }, body: { email: "STUDENT@example.com", password: "first-password" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.user.email, "student@example.com");
});

await test("login: locks after 10 failures for 15 minutes, even with the right password", async () => {
  for (let i = 0; i < 10; i += 1) {
    await call(auth, { method: "POST", query: { action: "login" }, body: { email: "ghost@example.com", password: "guess-" + i } });
  }
  let r = await call(auth, { method: "POST", query: { action: "login" }, body: { email: "ghost@example.com", password: "guess-x" } });
  assert.equal(r.status, 429);
  clock += 16 * 60_000;
  r = await call(auth, { method: "POST", query: { action: "login" }, body: { email: "ghost@example.com", password: "guess-y" } });
  assert.equal(r.status, 401);
});

await test("media: refuses signed-out and unpaid accounts, and checks the lesson id and method", async () => {
  let r = await call(media, { query: { id: "L001" } });
  assert.equal(r.status, 401);
  r = await call(media, { query: { id: "L001" }, cookie: session });
  assert.equal(r.status, 403);
  for (const id of ["", "L1", "../secret", "L001/../../x", "l001", "L0011"]) {
    r = await call(media, { query: { id }, cookie: session });
    assert.equal(r.status, 400, `id ${JSON.stringify(id)}`);
  }
  r = await call(media, { method: "POST", query: { id: "L001" }, cookie: session });
  assert.equal(r.status, 405);
});

await test("webhook: rejects missing, wrong, or stale signatures", async () => {
  const event = completed("txn_bad", "pri_pro_ny", { user_id: "1" });
  let r = await call(webhook, { method: "POST", body: JSON.stringify(event) });
  assert.equal(r.status, 401);
  r = await call(webhook, paddleEvent(event, { secret: "wrong" }));
  assert.equal(r.status, 401);
  r = await call(webhook, paddleEvent(event, { tsOffset: -301 }));
  assert.equal(r.status, 401);
  const signed = paddleEvent(event);
  r = await call(webhook, { ...signed, body: signed.body.replace("pri_pro_ny", "pri_plus_ny") });
  assert.equal(r.status, 401, "a changed body breaks the signature");
  assert.equal(accounts.purchases.length, 0);
  r = await call(webhook, { method: "GET" });
  assert.equal(r.status, 405);
});

await test("webhook: a completed purchase is recorded once under the buyer's account", async () => {
  const req = paddleEvent(completed("txn_1", "pri_pro_ny", { user_id: "1" }));
  assert.equal((await call(webhook, req)).status, 200);
  assert.equal((await call(webhook, req)).status, 200, "Paddle retries are harmless");
  assert.equal(accounts.purchases.length, 1);
  assert.deepEqual(accounts.purchases[0], {
    userId: 1,
    transactionId: "txn_1",
    priceId: "pri_pro_ny",
    plan: "pro",
    amountTotal: "10400",
    currency: "USD",
    status: "completed",
  });
  const r = await call(auth, { query: { action: "session" }, cookie: session });
  assert.equal(r.json.user.member, true);
  assert.equal(r.json.user.plan, "pro");
});

await test("media: a paying member gets signed links and captions text", async () => {
  const r = await call(media, { query: { id: "L042" }, cookie: session });
  assert.equal(r.status, 200);
  assert.equal(r.json.video, "https://signed.test/lessons/L042/video.mp4?sig=abc");
  assert.equal(r.json.poster, "https://signed.test/lessons/L042/poster.jpg?sig=abc");
  assert.equal(r.json.captions, "WEBVTT\n");
  assert.equal(r.headers["cache-control"], "no-store");
  const missing = await call(media, { query: { id: "L404" }, cookie: session });
  assert.equal(missing.json.captions, null);
});

await test("webhook: unknown prices and accounts are skipped; email lookup links a purchase without a user id", async () => {
  let r = await call(webhook, paddleEvent(completed("txn_x", "pri_other", { user_id: "1" })));
  assert.equal(r.json.ignored, "unknown_price");
  r = await call(webhook, paddleEvent(completed("txn_y", "pri_basic", null, "ctm_nobody")));
  assert.equal(r.json.ignored, "no_account");
  await accounts.createUser({ email: "second@example.com", name: null, passwordHash: await hashPassword("second-pass") });
  emailLookups = { ctm_2: "Second@Example.com" };
  r = await call(webhook, paddleEvent(completed("txn_z", "pri_plus", undefined, "ctm_2")));
  assert.equal(r.status, 200);
  assert.equal(accounts.purchases.find((p) => p.transactionId === "txn_z").userId, 2);
  assert.equal(accounts.purchases.length, 2);
});

await test("webhook: only an approved full refund removes access", async () => {
  const refund = (status, type) => ({
    event_type: "adjustment.updated",
    data: { action: "refund", status, type, transaction_id: "txn_1" },
  });
  await call(webhook, paddleEvent(refund("pending_approval", "full")));
  await call(webhook, paddleEvent(refund("approved", "partial")));
  assert.equal(accounts.purchases[0].status, "completed");
  await call(webhook, paddleEvent(refund("approved", "full")));
  assert.equal(accounts.purchases[0].status, "refunded");
  const r = await call(media, { query: { id: "L001" }, cookie: session });
  assert.equal(r.status, 403);
});

await test("free access from the members list counts as Pro", async () => {
  accounts.comps.add("student@example.com");
  const r = await call(auth, { query: { action: "session" }, cookie: session });
  assert.equal(r.json.user.plan, "pro");
  assert.equal(bestPlan(["basic", "pro-plus", "pro"]), "pro-plus");
  accounts.comps.delete("student@example.com");
});

let resetLink;
await test("forgot: same answer for unknown emails, and a 30-minute link for real ones", async () => {
  sent.length = 0;
  let r = await call(auth, { method: "POST", query: { action: "forgot" }, body: { email: "ghost@example.com" } });
  assert.deepEqual(r.json, { ok: true });
  assert.equal(sent.length, 0);
  r = await call(auth, { method: "POST", query: { action: "forgot" }, body: { email: "Student@example.com" } });
  assert.deepEqual(r.json, { ok: true });
  assert.equal(sent.length, 1);
  assert.match(sent[0].link, /^https:\/\/example\.test\/reset-password\?token=/);
  resetLink = new URL(sent[0].link);
});

await test("forgot: at most 5 emails an hour per account", async () => {
  for (let i = 0; i < 6; i += 1) {
    await call(auth, { method: "POST", query: { action: "forgot" }, body: { email: "second@example.com" } });
  }
  assert.equal(sent.filter((m) => m.to === "second@example.com").length, 5);
});

await test("reset: sets the new password once, signs in, and signs out old sessions", async () => {
  const token = resetLink.searchParams.get("token");
  let r = await call(auth, { method: "POST", query: { action: "reset" }, body: { token, password: "short" } });
  assert.equal(r.status, 400);
  r = await call(auth, { method: "POST", query: { action: "reset" }, body: { token, password: "second-password" } });
  assert.equal(r.status, 200);
  assert.ok(r.headers["set-cookie"]);
  const fresh = cookieFrom(r);
  r = await call(auth, { method: "POST", query: { action: "reset" }, body: { token, password: "third-password" } });
  assert.equal(r.status, 400, "the link works only once");
  r = await call(auth, { query: { action: "session" }, cookie: session });
  assert.equal(r.json.signedIn, false, "sessions from before the change are signed out");
  r = await call(auth, { query: { action: "session" }, cookie: fresh });
  assert.equal(r.json.signedIn, true);
  r = await call(auth, { method: "POST", query: { action: "login" }, body: { email: "student@example.com", password: "first-password" } });
  assert.equal(r.status, 401);
  r = await call(auth, { method: "POST", query: { action: "login" }, body: { email: "student@example.com", password: "second-password" } });
  assert.equal(r.status, 200);
});

await test("reset: expired links are refused", async () => {
  sent.length = 0;
  await call(auth, { method: "POST", query: { action: "forgot" }, body: { email: "student@example.com" } });
  const token = new URL(sent[0].link).searchParams.get("token");
  clock += 31 * 60_000;
  const r = await call(auth, { method: "POST", query: { action: "reset" }, body: { token, password: "fourth-password" } });
  assert.equal(r.status, 400);
});

await test("logout clears the cookie; unknown actions are 404", async () => {
  let r = await call(auth, { method: "POST", query: { action: "logout" } });
  assert.match(r.headers["set-cookie"], /Max-Age=0/);
  r = await call(auth, { query: { action: "nope" } });
  assert.equal(r.status, 404);
});

await test("paddle helpers: multiple signatures during key rotation, price mapping", async () => {
  const raw = '{"a":1}';
  const ts = Math.floor(clock / 1000);
  const good = createHmac("sha256", WEBHOOK_SECRET).update(`${ts}:${raw}`).digest("hex");
  assert.ok(verifyPaddleSignature(raw, `ts=${ts};h1=${"0".repeat(64)};h1=${good}`, WEBHOOK_SECRET, clock));
  assert.ok(!verifyPaddleSignature(raw, `ts=${ts}`, WEBHOOK_SECRET, clock));
  assert.equal(planForPrice("pri_basic_ny", PRICES), "basic");
  assert.equal(planForPrice("pri_plus", PRICES), "pro-plus");
  assert.equal(planForPrice(undefined, {}), null);
});

await test("storage: signed R2 links carry a signature and an expiry (no network)", async () => {
  Object.assign(process.env, {
    R2_ACCOUNT_ID: "acct123",
    R2_ACCESS_KEY_ID: "AKIAFAKE",
    R2_SECRET_ACCESS_KEY: "fakesecretfakesecretfakesecret",
    R2_BUCKET: "digprog-lessons",
  });
  const { presignGet } = await import("../api/_lib/storage.js");
  const url = new URL(await presignGet("lessons/L001/video.mp4", 600));
  assert.equal(url.hostname, "digprog-lessons.acct123.r2.cloudflarestorage.com");
  assert.equal(url.pathname, "/lessons/L001/video.mp4");
  assert.equal(url.searchParams.get("X-Amz-Expires"), "600");
  assert.ok(url.searchParams.get("X-Amz-Signature"));
});

console.log(`\n${passed} tests passed`);
