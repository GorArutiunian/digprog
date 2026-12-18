import { useState } from "react";
import type { FormEvent } from "react";
import { requestSignInLink } from "../lib/access";
import "./MemberSignIn.css";

type Props = {
  /** Why the form is showing. */
  reason?: "sign_in_required" | "not_a_member" | "expired";
};

const HEADINGS: Record<NonNullable<Props["reason"]>, string> = {
  sign_in_required: "Sign in to watch",
  not_a_member: "This email is not a member yet",
  expired: "That sign-in link has expired",
};

export function MemberSignIn({ reason = "sign_in_required" }: Props) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setState("sending");
    const result = await requestSignInLink(email);
    if (result.ok) {
      setState("sent");
    } else {
      setError(result.error);
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="member-signin" role="status">
        <h2>Check your email</h2>
        <p>
          If <strong>{email.trim()}</strong> is a DigProg member, a sign-in link is on its way. It works
          for 15 minutes. Look in spam or promotions if you do not see it.
        </p>
        <button type="button" className="member-signin-ghost" onClick={() => setState("idle")}>
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <form className="member-signin" onSubmit={onSubmit}>
      <h2>{HEADINGS[reason]}</h2>
      <p>
        Course videos are for DigProg members. Enter the email you enrolled with and we will send you a
        one-click sign-in link. No password.
      </p>
      <label htmlFor="member-email">Email</label>
      <input
        id="member-email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
      />
      {error && (
        <p className="member-signin-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Email me a sign-in link"}
      </button>
      <p className="member-signin-help">
        Not a member yet? <a href="mailto:support@digprog.com">Ask support</a> or join the{" "}
        <a href="/#join">waitlist</a>.
      </p>
    </form>
  );
}
