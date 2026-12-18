import { queryParam, sendJson } from "./http.js";
import { currentUser } from "./session.js";

export const LESSON_ID_RE = /^L\d{3}$/;

export const mediaKeys = (id) => ({
  video: `lessons/${id}/video.mp4`,
  poster: `lessons/${id}/poster.jpg`,
  captions: `lessons/${id}/captions.vtt`,
});

/**
 * GET /api/lesson-media?id=L001
 * Only a signed-in account with a purchase (or free access) gets links. Links expire, so a copied link stops working.
 */
export function createMediaHandler(deps) {
  return async function handler(req, res) {
    if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed." });
    try {
      const id = String(queryParam(req, "id") || "");
      if (!LESSON_ID_RE.test(id)) return sendJson(res, 400, { error: "Invalid lesson id." });

      const user = await currentUser(req, { secret: deps.secret(), accounts: deps.accounts, now: deps.now() });
      if (!user) return sendJson(res, 401, { error: "sign_in_required" });
      if (!(await deps.accounts.entitlement(user.email)).member) return sendJson(res, 403, { error: "not_a_member" });

      const keys = mediaKeys(id);
      const [video, poster, captions] = await Promise.all([
        deps.presign(keys.video),
        deps.presign(keys.poster),
        deps.readText(keys.captions),
      ]);
      return sendJson(res, 200, { video, poster, captions });
    } catch (err) {
      console.error("MEDIA_ERROR", err instanceof Error ? err.message : err);
      return sendJson(res, 500, { error: "Could not load the video. Please try again." });
    }
  };
}
