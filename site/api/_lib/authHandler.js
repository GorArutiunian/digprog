import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { passwordProblem } from "./passwords.js";
import { queryParam, readBody, sendJson, siteOrigin } from "./http.js";
import {
  RESET_TTL_SECONDS,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  currentUser,
  normalizeEmail,
  passwordFingerprint,
  readToken,
  sessionCookieHeader,
  signToken,
} from "./session.js";

const LOGIN_MAX_FAILURES = 10;
const LOGIN_WINDOW_MINUTES = 15;
const RESET_MAX_REQUESTS = 5;
const RESET_WINDOW_MINUTES = 60;
const CODE_TTL_MINUTES = 15;
const CODE_MAX_ATTEMPTS = 5;
const CODE_MAX_SENDS = 5;
const CODE_WINDOW_MINUTES = 60;

function cleanName(value) {
  return String(value || "").replace(/\p{Cc}/gu, "").trim().slice(0, 80) || null;
}

const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

/** Only a keyed hash of the code is stored, so a database leak does not reveal live codes. */
function codeHash(secret, email, code) {
  return createHmac("sha256", secret).update(`signup:${email}:${code}`).digest("hex");
}

function sameHash(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * One function serves every account action to stay under the free plan's function limit:
 *   POST /api/auth?action=signup  { name, email, password }  emails a 6-digit code; no account yet
 *   POST /api/auth?action=confirm { email, code }            creates the account and signs in
 *   POST /api/auth?action=resend  { email }                  emails a fresh code
 *   POST /api/auth?action=login   { email, password }
 *   POST /api/auth?action=logout
 *   GET  /api/auth?action=session -> { signedIn, user? }
 *   POST /api/auth?action=forgot  { email }            (always answers ok)
 *   POST /api/auth?action=reset   { token, password }
 */
export function createAuthHandler(deps) {
  return async function handler(req, res) {
    const action = queryParam(req, "action");
    try {
      const secret = deps.secret();
      const now = deps.now();
      const secure = siteOrigin(req).startsWith("https");
      const { accounts } = deps;

      const sessionHeader = (user) => ({
        "Set-Cookie": sessionCookieHeader(
          signToken("session", user.email, SESSION_TTL_SECONDS, secret, now, {
            pf: passwordFingerprint(user.password_hash),
          }),
          SESSION_TTL_SECONDS,
          secure,
        ),
      });
      const publicUser = async (user) => {
        const access = await accounts.entitlement(user.email);
        return { id: String(user.id), email: user.email, name: user.name || "", member: access.member, plan: access.plan };
      };

      const exists = () =>
        sendJson(res, 409, { error: "An account with this email already exists. Sign in instead.", code: "exists" });
      const tooManyCodes = () =>
        sendJson(res, 429, { error: "Too many codes sent to this email. Try again in an hour." });
      if (action === "signup" && req.method === "POST") {
        const body = readBody(req);
        const email = normalizeEmail(body.email);
        if (!email) return sendJson(res, 400, { error: "Enter a valid email address." });
        const problem = passwordProblem(body.password);
        if (problem) return sendJson(res, 400, { error: problem });
        if (await accounts.findUser(email)) return exists();
        if ((await accounts.countAttempts(email, "signup_code", CODE_WINDOW_MINUTES)) >= CODE_MAX_SENDS) {
          return tooManyCodes();
        }
        const code = newCode();
        await accounts.savePendingSignup({
          email,
          name: cleanName(body.name),
          passwordHash: await deps.hashPassword(body.password),
          codeHash: codeHash(secret, email, code),
          expiresAt: now + CODE_TTL_MINUTES * 60_000,
        });
        await accounts.recordAttempt(email, "signup_code");
        try {
          await deps.sendSignupCode({ to: email, code });
        } catch (err) {
          console.error("SIGNUP_CODE_EMAIL_ERROR", err instanceof Error ? err.message : err);
          return sendJson(res, 502, { error: "We couldn’t send the code. Check the email address and try again." });
        }
        return sendJson(res, 200, { ok: true, pending: true, email });
      }

      if (action === "resend" && req.method === "POST") {
        const email = normalizeEmail(readBody(req).email);
        if (!email) return sendJson(res, 400, { error: "Enter a valid email address." });
        const pending = await accounts.findPendingSignup(email);
        if (!pending) return sendJson(res, 400, { error: "This sign-up has expired. Start again.", code: "restart" });
        if ((await accounts.countAttempts(email, "signup_code", CODE_WINDOW_MINUTES)) >= CODE_MAX_SENDS) {
          return tooManyCodes();
        }
        const code = newCode();
        await accounts.updatePendingCode(email, codeHash(secret, email, code), now + CODE_TTL_MINUTES * 60_000);
        await accounts.recordAttempt(email, "signup_code");
        try {
          await deps.sendSignupCode({ to: email, code });
        } catch (err) {
          console.error("SIGNUP_CODE_EMAIL_ERROR", err instanceof Error ? err.message : err);
          return sendJson(res, 502, { error: "We couldn’t send the code. Please try again." });
        }
        return sendJson(res, 200, { ok: true });
      }

      if (action === "confirm" && req.method === "POST") {
        const body = readBody(req);
        const email = normalizeEmail(body.email);
        const code = String(body.code ?? "").replace(/\D/g, "");
        if (!email || code.length !== 6) return sendJson(res, 400, { error: "Enter the 6-digit code from your email." });
        const pending = await accounts.findPendingSignup(email);
        if (!pending) return sendJson(res, 400, { error: "This sign-up has expired. Start again.", code: "restart" });
        if (pending.attempts >= CODE_MAX_ATTEMPTS) {
          return sendJson(res, 429, { error: "Too many wrong codes. Send yourself a new code.", code: "resend" });
        }
        if (pending.expiresAt < now) {
          return sendJson(res, 400, { error: "This code has expired. Send yourself a new code.", code: "resend" });
        }
        if (!sameHash(pending.code_hash, codeHash(secret, email, code))) {
          await accounts.countPendingFailure(email);
          return sendJson(res, 400, { error: "That code isn’t right. Check the email and try again." });
        }
        const user = await accounts.createUser({ email, name: pending.name, passwordHash: pending.password_hash });
        await accounts.deletePendingSignup(email);
        if (!user) return exists();
        return sendJson(res, 200, { ok: true, user: await publicUser(user) }, sessionHeader(user));
      }

      if (action === "login" && req.method === "POST") {
        const body = readBody(req);
        const email = normalizeEmail(body.email);
        if (!email || typeof body.password !== "string" || !body.password) {
          return sendJson(res, 400, { error: "Enter your email and password." });
        }
        if ((await accounts.countAttempts(email, "login_fail", LOGIN_WINDOW_MINUTES)) >= LOGIN_MAX_FAILURES) {
          return sendJson(res, 429, { error: "Too many attempts. Wait 15 minutes or reset your password." });
        }
        const user = await accounts.findUser(email);
        const ok = await deps.verifyPassword(body.password, user?.password_hash ?? null);
        if (!user || !ok) {
          await accounts.recordAttempt(email, "login_fail");
          return sendJson(res, 401, { error: "Email or password is incorrect." });
        }
        return sendJson(res, 200, { ok: true, user: await publicUser(user) }, sessionHeader(user));
      }

      if (action === "logout" && req.method === "POST") {
        return sendJson(res, 200, { ok: true }, {
          "Set-Cookie": `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`,
        });
      }

      if (action === "session" && req.method === "GET") {
        const user = await currentUser(req, { secret, accounts, now });
        if (!user) return sendJson(res, 200, { signedIn: false });
        return sendJson(res, 200, { signedIn: true, user: await publicUser(user) });
      }

      if (action === "forgot" && req.method === "POST") {
        const email = normalizeEmail(readBody(req).email);
        if (!email) return sendJson(res, 400, { error: "Enter a valid email address." });
        // Same answer whether or not the account exists, so nobody can probe for emails.
        const user = await accounts.findUser(email);
        if (user && (await accounts.countAttempts(email, "reset_request", RESET_WINDOW_MINUTES)) < RESET_MAX_REQUESTS) {
          await accounts.recordAttempt(email, "reset_request");
          const token = signToken("reset", email, RESET_TTL_SECONDS, secret, now, {
            pf: passwordFingerprint(user.password_hash),
          });
          try {
            await deps.sendResetEmail({ to: email, link: `${siteOrigin(req)}/reset-password?token=${encodeURIComponent(token)}` });
          } catch (err) {
            console.error("RESET_EMAIL_ERROR", err instanceof Error ? err.message : err);
          }
        }
        return sendJson(res, 200, { ok: true });
      }

      if (action === "reset" && req.method === "POST") {
        const body = readBody(req);
        const data = readToken(body.token, "reset", secret, now);
        const user = data ? await accounts.findUser(data.e) : null;
        if (!user || data.pf !== passwordFingerprint(user.password_hash)) {
          return sendJson(res, 400, { error: "This reset link is invalid, expired, or already used. Ask for a new one." });
        }
        const problem = passwordProblem(body.password);
        if (problem) return sendJson(res, 400, { error: problem });
        const passwordHash = await deps.hashPassword(body.password);
        await accounts.updatePassword(user.id, passwordHash);
        const updated = { ...user, password_hash: passwordHash };
        return sendJson(res, 200, { ok: true, user: await publicUser(updated) }, sessionHeader(updated));
      }

      return sendJson(res, 404, { error: "Not found." });
    } catch (err) {
      console.error("AUTH_ERROR", err instanceof Error ? err.message : err);
      return sendJson(res, 500, { error: "Something went wrong. Please try again." });
    }
  };
}
