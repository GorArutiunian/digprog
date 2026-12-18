export type Account = {
  id: string;
  email: string;
  name: string;
  /** True once the account has a purchase (or free access). */
  member: boolean;
  plan: string | null;
};

export type AuthResult = { ok: true; user: Account } | { ok: false; error: string; code?: string };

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

const OFFLINE = "Could not reach the server. Check your connection and try again.";
const FAILED = "Something went wrong. Please try again.";

async function post(action: string, body: object = {}) {
  const res = await fetch(`/api/auth?action=${action}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string; user?: Account };
  return { res, data };
}

async function accountAction(action: string, body: object): Promise<AuthResult> {
  try {
    const { res, data } = await post(action, body);
    if (!res.ok || !data.user) return { ok: false, error: data.error ?? FAILED, code: data.code };
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: OFFLINE };
  }
}

type Sent = { ok: true } | { ok: false; error: string; code?: string };

async function sendAction(action: string, body: object): Promise<Sent> {
  try {
    const { res, data } = await post(action, body);
    return res.ok ? { ok: true } : { ok: false, error: data.error ?? FAILED, code: data.code };
  } catch {
    return { ok: false, error: OFFLINE };
  }
}

/** Step 1 of sign-up: emails a 6-digit code. No account exists until confirmSignUp succeeds. */
export const startSignUp = (name: string, email: string, password: string) =>
  sendAction("signup", { name, email, password });

export const resendSignUpCode = (email: string) => sendAction("resend", { email });

/** Step 2 of sign-up: the emailed code creates the account and signs in. */
export const confirmSignUp = (email: string, code: string) => accountAction("confirm", { email, code });

export const signIn = (email: string, password: string) => accountAction("login", { email, password });

export const resetPassword = (token: string, password: string) => accountAction("reset", { token, password });

/** Always reports success for a valid email, whether or not an account exists. */
export async function requestPasswordReset(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { res, data } = await post("forgot", { email });
    return res.ok ? { ok: true } : { ok: false, error: data.error ?? FAILED };
  } catch {
    return { ok: false, error: OFFLINE };
  }
}

export async function signOut() {
  try {
    await post("logout");
  } catch {
    // The cookie expires on its own; the page still forgets the user.
  }
}

/** The signed-in account, null when signed out. Throws when the server cannot be reached. */
export async function fetchAccount(): Promise<Account | null> {
  const res = await fetch("/api/auth?action=session", { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Session check failed (${res.status}).`);
  const data = (await res.json()) as { signedIn: boolean; user?: Account };
  return data.signedIn && data.user ? data.user : null;
}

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
    return { status: "error", message: OFFLINE };
  }
}
