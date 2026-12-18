export type LessonMedia = {
  video: string;
  poster: string;
  captions: string | null;
};

export type MediaResult =
  | { status: "ok"; media: LessonMedia }
  | { status: "sign_in_required" }
  | { status: "not_a_member" }
  | { status: "error"; message: string };

/** Asks the server for short-lived video links. Only signed-in members get them. */
export async function fetchLessonMedia(id: string, signal?: AbortSignal): Promise<MediaResult> {
  try {
    const res = await fetch(`/api/lesson-media?id=${encodeURIComponent(id)}`, {
      credentials: "same-origin",
      signal,
    });
    if (res.status === 401) return { status: "sign_in_required" };
    if (res.status === 403) return { status: "not_a_member" };
    if (!res.ok) return { status: "error", message: "The video could not be loaded. Please try again." };
    return { status: "ok", media: (await res.json()) as LessonMedia };
  } catch {
    return { status: "error", message: "Could not reach the server. Check your connection and try again." };
  }
}

/** Emails a sign-in link. The server gives the same answer for members and non-members. */
export async function requestSignInLink(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/auth?action=request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) return { ok: false, error: data.error ?? "Something went wrong. Please try again." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your connection and try again." };
  }
}
