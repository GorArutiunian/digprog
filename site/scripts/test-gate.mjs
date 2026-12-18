// Offline tests for the member gate. No database, email, or storage account needed.
//   node scripts/test-gate.mjs
import assert from "node:assert/strict";
import { createAuthHandler } from "../api/_lib/authHandler.js";
import { createMediaHandler } from "../api/_lib/mediaHandler.js";
import { SESSION_COOKIE, signToken, verifyToken } from "../api/_lib/session.js";

const SECRET = "x".repeat(40);
const members = new Set(["student@example.com"]);
const sent = [];
let clock = Date.parse("2026-12-18T12:00:00Z");

const deps = {
  secret: () => SECRET,
  isMember: async (email) => members.has(email),
  sendLoginEmail: async (mail) => sent.push(mail),
  now: () => clock,
};

function call(handler, { method = "GET", query = {}, body, cookie } = {}) {
  return new Promise((resolve) => {
    const headers = {};
    const res = {
      statusCode: 200,
      setHeader: (k, v) => (headers[k.toLowerCase()] = v),
      end: (data) =>
        resolve({
          status: res.statusCode,
          headers,
          json: data ? JSON.parse(data) : null,
        }),
    };
    handler({ method, query, body, headers: { host: "example.test", cookie } }, res);
  });
}

const auth = createAuthHandler(deps);
const media = createMediaHandler({
  secret: deps.secret,
  isMember: deps.isMember,
  now: deps.now,
  presign: async (key) => `https://signed.test/${key}?sig=abc`,
  readText: async (key) => (key.endsWith("L404/captions.vtt") ? null : "WEBVTT\n"),
});

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`ok  ${name}`);
}

await test("tokens round-trip, expire, and reject tampering or the wrong type", async () => {
  const token = signToken("session", "a@b.co", 60, SECRET, clock);
  assert.equal(verifyToken(token, "session", SECRET, clock), "a@b.co");
  assert.equal(verifyToken(token, "session", SECRET, clock + 61_000), null, "expired");
  assert.equal(verifyToken(token, "login", SECRET, clock), null, "wrong type");
  assert.equal(verifyToken(token, "session", "y".repeat(40), clock), null, "wrong secret");
  const [payload, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ t: "session", e: "evil@x.co", exp: 9e9 })).toString("base64url");
  assert.equal(verifyToken(`${forged}.${sig}`, "session", SECRET, clock), null, "forged payload");
  assert.equal(verifyToken(`${payload}.`, "session", SECRET, clock), null);
  assert.equal(verifyToken("garbage", "session", SECRET, clock), null);
  assert.equal(verifyToken(undefined, "session", SECRET, clock), null);
});

await test("request: rejects a bad email", async () => {
  const r = await call(auth, { method: "POST", query: { action: "request" }, body: { email: "nope" } });
  assert.equal(r.status, 400);
});

await test("request: non-member gets the same answer and no email is sent", async () => {
  sent.length = 0;
  const r = await call(auth, { method: "POST", query: { action: "request" }, body: { email: "stranger@example.com" } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { ok: true });
  assert.equal(sent.length, 0);
});

let loginLink;
await test("request: member gets an emailed link (case-insensitive)", async () => {
  sent.length = 0;
  const r = await call(auth, { method: "POST", query: { action: "request" }, body: { email: "  Student@Example.com " } });
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "student@example.com");
  assert.match(sent[0].link, /^https:\/\/example\.test\/api\/auth\?action=verify&token=/);
  loginLink = new URL(sent[0].link);
});

let sessionCookie;
await test("verify: a valid link sets an HttpOnly session cookie and redirects", async () => {
  const token = loginLink.searchParams.get("token");
  const r = await call(auth, { query: { action: "verify", token } });
  assert.equal(r.status, 302);
  assert.equal(r.headers.location, "/app/learn");
  const cookie = r.headers["set-cookie"];
  assert.match(cookie, new RegExp(`^${SESSION_COOKIE}=`));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  sessionCookie = cookie.split(";")[0];
});

await test("verify: expired, forged, and revoked links are refused", async () => {
  const token = loginLink.searchParams.get("token");
  clock += 16 * 60 * 1000;
  let r = await call(auth, { query: { action: "verify", token } });
  assert.equal(r.headers.location, "/signin?error=expired");
  assert.equal(r.headers["set-cookie"], undefined);
  clock -= 16 * 60 * 1000;
  r = await call(auth, { query: { action: "verify", token: "abc.def" } });
  assert.equal(r.headers.location, "/signin?error=expired");
  members.delete("student@example.com");
  r = await call(auth, { query: { action: "verify", token } });
  assert.equal(r.headers.location, "/signin?error=notmember");
  members.add("student@example.com");
});

await test("session: reports membership, and drops it when revoked", async () => {
  let r = await call(auth, { query: { action: "session" }, cookie: sessionCookie });
  assert.deepEqual(r.json, { member: true, email: "student@example.com" });
  r = await call(auth, { query: { action: "session" } });
  assert.deepEqual(r.json, { member: false });
  members.delete("student@example.com");
  r = await call(auth, { query: { action: "session" }, cookie: sessionCookie });
  assert.deepEqual(r.json, { member: false });
  members.add("student@example.com");
});

await test("media: refuses without a session, with a wrong-type token, or for non-members", async () => {
  let r = await call(media, { query: { id: "L001" } });
  assert.equal(r.status, 401);
  const loginAsSession = `${SESSION_COOKIE}=${signToken("login", "student@example.com", 600, SECRET, clock)}`;
  r = await call(media, { query: { id: "L001" }, cookie: loginAsSession });
  assert.equal(r.status, 401, "a sign-in link token must not work as a session");
  const outsider = `${SESSION_COOKIE}=${signToken("session", "stranger@example.com", 600, SECRET, clock)}`;
  r = await call(media, { query: { id: "L001" }, cookie: outsider });
  assert.equal(r.status, 403);
});

await test("media: validates the lesson id and the method", async () => {
  for (const id of ["", "L1", "../secret", "L001/../../x", "l001", "L0011"]) {
    const r = await call(media, { query: { id }, cookie: sessionCookie });
    assert.equal(r.status, 400, `id ${JSON.stringify(id)}`);
  }
  const r = await call(media, { method: "POST", query: { id: "L001" }, cookie: sessionCookie });
  assert.equal(r.status, 405);
});

await test("media: a member gets signed links and captions text", async () => {
  const r = await call(media, { query: { id: "L042" }, cookie: sessionCookie });
  assert.equal(r.status, 200);
  assert.equal(r.json.video, "https://signed.test/lessons/L042/video.mp4?sig=abc");
  assert.equal(r.json.poster, "https://signed.test/lessons/L042/poster.jpg?sig=abc");
  assert.equal(r.json.captions, "WEBVTT\n");
  assert.equal(r.headers["cache-control"], "no-store");
  const missing = await call(media, { query: { id: "L404" }, cookie: sessionCookie });
  assert.equal(missing.json.captions, null);
});

await test("logout clears the cookie", async () => {
  const r = await call(auth, { method: "POST", query: { action: "logout" } });
  assert.match(r.headers["set-cookie"], /Max-Age=0/);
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
