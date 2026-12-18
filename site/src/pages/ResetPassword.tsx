import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthCard } from "../components/AuthCard";
import { resetPassword } from "../lib/access";
import { useSession } from "../lib/session";

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const navigate = useNavigate();
  const { setUser } = useSession();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don’t match.");
    setBusy(true);
    const result = await resetPassword(token, password);
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    setUser(result.user);
    navigate("/app/learn", { replace: true });
  }

  if (!token) {
    return (
      <AuthCard title="Reset link missing" lead="Open the link from your email again, or ask for a new one.">
        <Link to="/forgot-password" className="auth-submit">
          Ask for a new link
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password" lead="This signs you out on every other device.">
      <form onSubmit={onSubmit}>
        <label>
          New password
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
        <label>
          Repeat new password
          <input
            type="password"
            required
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        {error && (
          <p className="auth-error" role="alert">
            {error} {error.includes("reset link") && <Link to="/forgot-password">Ask for a new link</Link>}
          </p>
        )}
        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? "Saving…" : "Save password and sign in"}
        </button>
      </form>
    </AuthCard>
  );
}
