import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { AuthCard } from "../components/AuthCard";
import { signUp } from "../lib/access";
import { safeNext, useSession } from "../lib/session";

export function SignUp() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const { user, setUser } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; exists: boolean } | null>(null);

  if (user && !busy) return <Navigate to={next} replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError({ message: "Use at least 8 characters for your password.", exists: false });
      return;
    }
    setBusy(true);
    const result = await signUp(name, email, password);
    if (!result.ok) {
      setError({ message: result.error, exists: result.code === "exists" });
      setBusy(false);
      return;
    }
    setUser(result.user);
    navigate(next, { replace: true });
  }

  const signInLink = `/signin?next=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title="Create your account"
      lead={
        next.startsWith("/checkout")
          ? "Your purchase is saved to this account, so you can sign in on any device."
          : "Free to create. Lesson 1 is included; buy a plan any time to unlock the full course."
      }
    >
      <form onSubmit={onSubmit}>
        <label>
          <span>
            Name <span className="optional">(optional)</span>
          </span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Alex" />
        </label>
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
          Password
          <input
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
          />
        </label>
        {error && (
          <p className="auth-error" role="alert">
            {error.exists ? (
              <>
                An account with this email already exists. <Link to={signInLink}>Sign in instead</Link>.
              </>
            ) : (
              error.message
            )}
          </p>
        )}
        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
        <p className="auth-fine">
          By creating an account you agree to the <Link to="/terms">Terms</Link> and{" "}
          <Link to="/privacy">Privacy policy</Link>.
        </p>
      </form>
      <p className="auth-switch">
        Already have an account? <Link to={signInLink}>Sign in</Link>
      </p>
    </AuthCard>
  );
}
