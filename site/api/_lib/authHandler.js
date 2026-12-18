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

function cleanName(value) {
  return String(value || "").replace(/\p{Cc}/gu, "").trim().slice(0, 80) || null;
}

/**
 * One function serves every account action to stay under the free plan's function limit:
 *   POST /api/auth?action=signup  { name, email, password }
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

      if (action === "signup" && req.method === "POST") {
        const body = readBody(req);
        const email = normalizeEmail(body.email);
        if (!email) return sendJson(res, 400, { error: "Enter a valid email address." });
        const problem = passwordProblem(body.password);
        if (problem) return sendJson(res, 400, { error: problem });
        const user = await accounts.createUser({
          email,
          name: cleanName(body.name),
          passwordHash: await deps.hashPassword(body.password),
        });
        if (!user) {
          return sendJson(res, 409, { error: "An account with this email already exists. Sign in instead.", code: "exists" });
        }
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
