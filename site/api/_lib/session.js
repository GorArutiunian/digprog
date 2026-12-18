// Stateless signed tokens for the member sign-in link and the session cookie.
// Nothing is stored: the token carries its own expiry and an HMAC signature.
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "dp_session";
export const LOGIN_TTL_SECONDS = 15 * 60; // emailed sign-in link
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // cookie lifetime

const EMAIL_RE =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function normalizeEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

function b64url(input) {
  return Buffer.from(input).toString("base64url");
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

/** type is "login" or "session". Returns "<payload>.<signature>". */
export function signToken(type, email, ttlSeconds, secret, nowMs = Date.now()) {
  const payload = b64url(
    JSON.stringify({ t: type, e: email, exp: Math.floor(nowMs / 1000) + ttlSeconds }),
  );
  return `${payload}.${hmac(payload, secret)}`;
}

/** Returns the email when the token is genuine, unexpired, and of the expected type. */
export function verifyToken(token, type, secret, nowMs = Date.now()) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = hmac(payload, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.t !== type) return null;
    if (typeof data.exp !== "number" || data.exp * 1000 < nowMs) return null;
    return normalizeEmail(data.e);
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
  const flags = [`${SESSION_COOKIE}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  flags.push(`Max-Age=${maxAgeSeconds}`);
  if (secure) flags.push("Secure");
  return flags.join("; ");
}

/** Email from a valid session cookie, or null. Does not check the members list. */
export function sessionEmail(req, secret, nowMs = Date.now()) {
  return verifyToken(readCookie(req, SESSION_COOKIE), "session", secret, nowMs);
}
