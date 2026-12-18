import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { AuthCard } from "../components/AuthCard";
import { confirmSignUp, resendSignUpCode, startSignUp } from "../lib/access";
import { safeNext, useSession } from "../lib/session";

const RESEND_WAIT_SECONDS = 30;

export function SignUp() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const { user, setUser } = useSession();
  const [step, setStep] = useState<"details" | "code">("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; exists?: boolean } | null>(null);
  const [notice, setNotice] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  if (user && !busy) return <Navigate to={next} replace />;

  async function onDetails(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError({ message: "Use at least 8 characters for your password." });
      return;
    }
    setBusy(true);
    const result = await startSignUp(name, email, password);
    setBusy(false);
    if (!result.ok) {
      setError({ message: result.error, exists: result.code === "exists" });
      return;
    }
    setCode("");
    setNotice("");
    setWait(RESEND_WAIT_SECONDS);
    setStep("code");
  }

  async function onCode(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice("");
    setBusy(true);
    const result = await confirmSignUp(email, code);
    if (!result.ok) {
      setBusy(false);
      if (result.code === "restart") {
        setStep("details");
      }
      setError({ message: result.error, exists: result.code === "exists" });
      return;
    }
    setUser(result.user);
    navigate(next, { replace: true });
  }

  async function onResend() {
    setError(null);
    setNotice("");
    const result = await resendSignUpCode(email);
    if (!result.ok) {
      if (result.code === "restart") setStep("details");
      setError({ message: result.error });
      return;
    }
    setCode("");
    setWait(RESEND_WAIT_SECONDS);
    setNotice("A new code is on its way.");
  }

  const signInLink = `/signin?next=${encodeURIComponent(next)}`;
  const errorBox = error && (
    <p className="auth-error" role="alert">
      {error.exists ? (
        <>
          An account with this email already exists. <Link to={signInLink}>Sign in instead</Link>.
        </>
      ) : (
        error.message
      )}
    </p>
  );

  if (step === "code") {
    return (
      <AuthCard
        title="Check your email"
        lead={
          <>
            We sent a 6-digit code to <strong>{email.trim()}</strong>. Enter it below to create your account. Look in
            spam or promotions if you don’t see it.
          </>
        }
      >
        <form onSubmit={onCode}>
          <label>
            Verification code
            <input
              className="auth-code"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              autoFocus
            />
          </label>
          {errorBox}
          {notice && (
            <p className="auth-switch" role="status">
              {notice}
            </p>
          )}
          <button type="submit" className="auth-submit" disabled={busy || code.length !== 6}>
            {busy ? "Creating account…" : "Verify and create account"}
          </button>
        </form>
        <button type="button" className="auth-secondary" onClick={onResend} disabled={wait > 0}>
          {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
        </button>
        <p className="auth-switch">
          Wrong email?{" "}
          <button
            type="button"
            className="auth-link"
            onClick={() => {
              setError(null);
              setStep("details");
            }}
          >
            Change it
          </button>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      lead={
        next.startsWith("/checkout")
          ? "Your purchase is saved to this account, so you can sign in on any device."
          : "Free to create. Lesson 1 is included; buy a plan any time to unlock the full course."
      }
    >
      <form onSubmit={onDetails}>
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
        {errorBox}
        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? "Sending code…" : "Continue"}
        </button>
        <p className="auth-fine">
          We’ll email you a code to confirm it’s your address. By creating an account you agree to the{" "}
          <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy policy</Link>.
        </p>
      </form>
      <p className="auth-switch">
        Already have an account? <Link to={signInLink}>Sign in</Link>
      </p>
    </AuthCard>
  );
}
