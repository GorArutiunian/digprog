// Stateless signed tokens for the session cookie and password-reset links.
// The token carries its own expiry and an HMAC signature; nothing is stored server-side.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "dp_session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const RESET_TTL_SECONDS = 30 * 60;

const EMAIL_RE =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function normalizeEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

/**
 * Short digest of the stored password hash. Session and reset tokens embed it, so changing
 * the password signs out every existing session and makes a used reset link stop working.
 */
export function passwordFingerprint(passwordHash) {
  return createHash("sha256").update(String(passwordHash)).digest("base64url").slice(0, 16);
}

function hmac(data, secret) {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

export function requireSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set to a random string of at least 32 characters.");
  }
  return secret;
}

/** type is "session" or "reset". Returns "<payload>.<signature>". */
export function signToken(type, email, ttlSeconds, secret, nowMs = Date.now(), extra = {}) {
  const payload = Buffer.from(
    JSON.stringify({ ...extra, t: type, e: email, exp: Math.floor(nowMs / 1000) + ttlSeconds }),
  ).toString("base64url");
  return `${payload}.${hmac(payload, secret)}`;
}

/** Returns the token's data (with a normalized `e`) when genuine, unexpired, and of the given type. */
export function readToken(token, type, secret, nowMs = Date.now()) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const a = Buffer.from(signature);
  const b = Buffer.from(hmac(payload, secret));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.t !== type) return null;
    if (typeof data.exp !== "number" || data.exp * 1000 < nowMs) return null;
    const email = normalizeEmail(data.e);
    return email ? { ...data, e: email } : null;
  } catch {
    return null;
  }
}

export function readCookie(req, name) {
  const header = req.headers?.cookie || "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
}

export function sessionCookieHeader(value, maxAgeSeconds, secure = true) {
  const flags = [`${SESSION_COOKIE}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSeconds}`];
  if (secure) flags.push("Secure");
  return flags.join("; ");
}

/** The signed-in user, or null. Rejects sessions issued before the latest password change. */
export async function currentUser(req, { secret, accounts, now = Date.now() }) {
  const data = readToken(readCookie(req, SESSION_COOKIE), "session", secret, now);
  if (!data) return null;
  const user = await accounts.findUser(data.e);
  if (!user || data.pf !== passwordFingerprint(user.password_hash)) return null;
  return user;
}
