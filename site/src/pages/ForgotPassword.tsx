import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { AuthCard } from "../components/AuthCard";
import { requestPasswordReset } from "../lib/access";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setState("sending");
    const result = await requestPasswordReset(email);
    if (result.ok) {
      setState("sent");
    } else {
      setError(result.error);
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <AuthCard title="Check your email">
        <p className="auth-lead" role="status">
          If <strong>{email.trim()}</strong> has a DigProg account, a link to choose a new password is on its way. It
          works for 30 minutes. Look in spam or promotions if you don’t see it.
        </p>
        <button type="button" className="auth-secondary" onClick={() => setState("idle")}>
          Use a different email
        </button>
        <p className="auth-switch">
          <Link to="/signin">Back to sign in</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Forgot your password?" lead="Enter your account email and we’ll send you a link to choose a new one.">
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
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="auth-submit" disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : "Email me a reset link"}
        </button>
      </form>
      <p className="auth-switch">
        Remembered it? <Link to="/signin">Sign in</Link>
      </p>
    </AuthCard>
  );
}
