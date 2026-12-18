import { createHmac, timingSafeEqual } from "node:crypto";

const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

/**
 * Checks the Paddle-Signature header ("ts=...;h1=..."): an HMAC-SHA256 of "ts:rawBody" with the
 * notification destination's secret key. During key rotation Paddle may send several h1 values.
 */
export function verifyPaddleSignature(rawBody, header, secret, nowMs = Date.now()) {
  if (!header || !secret || typeof rawBody !== "string") return false;
  let ts = null;
  const signatures = [];
  for (const part of String(header).split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key === "ts") ts = value;
    else if (key === "h1") signatures.push(value);
  }
  if (!ts || !/^\d+$/.test(ts) || !signatures.length) return false;
  if (Math.abs(nowMs / 1000 - Number(ts)) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest("hex"));
  return signatures.some((signature) => {
    const actual = Buffer.from(signature);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
}

/** Maps a Paddle price to a plan. Each plan has a regular price and a New Year price. */
export function planForPrice(priceId, env = process.env) {
  if (!priceId) return null;
  const prices = {
    basic: [env.VITE_PADDLE_PRICE_BASIC, env.VITE_PADDLE_PRICE_BASIC_NY],
    pro: [env.VITE_PADDLE_PRICE_PRO, env.VITE_PADDLE_PRICE_PRO_NY],
    "pro-plus": [env.VITE_PADDLE_PRICE_PRO_PLUS, env.VITE_PADDLE_PRICE_PRO_PLUS_NY],
  };
  for (const [plan, ids] of Object.entries(prices)) {
    if (ids.filter(Boolean).includes(priceId)) return plan;
  }
  return null;
}

/** The exact bytes Paddle signed. The stream must be read before req.body is touched, which would parse it. */
export async function readRawBody(req) {
  if (typeof req[Symbol.asyncIterator] === "function" && !req.readableEnded) {
    const chunks = [];
    for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    if (chunks.length) return Buffer.concat(chunks).toString("utf8");
  }
  if (typeof req.body === "string") return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString("utf8");
  return "";
}

/** Fallback when a transaction has no user id: look up the customer's email. Needs PADDLE_API_KEY. */
export async function customerEmail(customerId) {
  const key = process.env.PADDLE_API_KEY;
  if (!key || !customerId) return null;
  const base = process.env.VITE_PADDLE_ENV === "sandbox" ? "https://sandbox-api.paddle.com" : "https://api.paddle.com";
  const response = await fetch(`${base}/customers/${encodeURIComponent(customerId)}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!response.ok) throw new Error(`Paddle customer lookup failed (${response.status}).`);
  const json = await response.json();
  return json?.data?.email ?? null;
}
