import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { AuthCard } from "../components/AuthCard";
import { signIn } from "../lib/access";
import { safeNext, useSession } from "../lib/session";

export function SignIn() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const { user, setUser } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user && !busy) return <Navigate to={next} replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const result = await signIn(email, password);
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    setUser(result.user);
    navigate(next, { replace: true });
  }

  const withNext = (path: string) => `${path}?next=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title="Sign in"
      lead={next.startsWith("/checkout") ? "Sign in to finish your purchase." : "Welcome back to DigProg."}
    >
      <form onSubmit={onSubmit}>
        <label>
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
          />
        </label>
        <label>
          <span className="auth-label-row">
            Password
            <Link to="/forgot-password">Forgot password?</Link>
          </span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="auth-switch">
        New to DigProg? <Link to={withNext("/signup")}>Create an account</Link>
      </p>
    </AuthCard>
  );
}
