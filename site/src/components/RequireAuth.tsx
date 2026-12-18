import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useSession } from "../lib/session";
import "../pages/Auth.css";

/** Sends signed-out visitors to sign in (or sign up) and brings them back afterwards. */
export function RequireAuth({ children, send = "signin" }: { children: ReactNode; send?: "signin" | "signup" }) {
  const { status, user, refresh } = useSession();
  const location = useLocation();

  if (status === "loading") {
    return (
      <main className="auth-page">
        <p className="auth-wait">Loading your account…</p>
      </main>
    );
  }
  if (status === "error") {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <h1>Can’t reach DigProg</h1>
          <p className="auth-lead">Check your connection and try again.</p>
          <button type="button" className="auth-submit" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      </main>
    );
  }
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/${send}?next=${next}`} replace />;
  }
  return <>{children}</>;
}
