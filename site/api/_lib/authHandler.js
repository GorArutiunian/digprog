import { queryParam, readBody, redirect, sendJson, siteOrigin } from "./http.js";
import {
  LOGIN_TTL_SECONDS,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  normalizeEmail,
  sessionCookieHeader,
  sessionEmail,
  signToken,
  verifyToken,
} from "./session.js";

/**
 * One function serves four actions to stay under the free plan's function limit:
 *   POST /api/auth?action=request   { email }  -> emails a sign-in link to members
 *   GET  /api/auth?action=verify&token=...     -> sets the session cookie, redirects
 *   GET  /api/auth?action=session              -> { member, email? }
 *   POST /api/auth?action=logout               -> clears the cookie
 */
export function createAuthHandler(deps) {
  return async function handler(req, res) {
    const action = queryParam(req, "action");
    try {
      const secret = deps.secret();
      const secure = siteOrigin(req).startsWith("https");

      if (action === "request" && req.method === "POST") {
        const email = normalizeEmail(readBody(req).email);
        if (!email) return sendJson(res, 400, { ok: false, error: "Enter a valid email address." });
        // Same answer whether or not the email is a member, so nobody can probe the list.
        if (await deps.isMember(email)) {
          const token = signToken("login", email, LOGIN_TTL_SECONDS, secret, deps.now());
          const link = `${siteOrigin(req)}/api/auth?action=verify&token=${encodeURIComponent(token)}`;
          try {
            await deps.sendLoginEmail({ to: email, link });
          } catch (err) {
            console.error("LOGIN_EMAIL_ERROR", err instanceof Error ? err.message : err);
          }
        }
        return sendJson(res, 200, { ok: true });
      }

      if (action === "verify" && req.method === "GET") {
        const email = verifyToken(queryParam(req, "token"), "login", secret, deps.now());
        if (!email) return redirect(res, "/signin?error=expired");
        if (!(await deps.isMember(email))) return redirect(res, "/signin?error=notmember");
        const session = signToken("session", email, SESSION_TTL_SECONDS, secret, deps.now());
        return redirect(res, "/app/learn", {
          "Set-Cookie": sessionCookieHeader(session, SESSION_TTL_SECONDS, secure),
        });
      }

      if (action === "session" && req.method === "GET") {
        const email = sessionEmail(req, secret, deps.now());
        if (email && (await deps.isMember(email))) return sendJson(res, 200, { member: true, email });
        return sendJson(res, 200, { member: false });
      }

      if (action === "logout" && req.method === "POST") {
        return sendJson(res, 200, { ok: true }, {
          "Set-Cookie": `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`,
        });
      }

      return sendJson(res, 404, { error: "Not found." });
    } catch (err) {
      console.error("AUTH_ERROR", err instanceof Error ? err.message : err);
      return sendJson(res, 500, { error: "Something went wrong. Please try again." });
    }
  };
}
