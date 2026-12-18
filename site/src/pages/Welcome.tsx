import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthCard } from "../components/AuthCard";
import { findPlan, ownsPlan, planName } from "../lib/pricing";
import { useSession } from "../lib/session";

const POLL_MS = 2000;
const MAX_TRIES = 30;
const CONTACT = "support@digprog.com";

/** Paddle sends buyers here. Access appears once Paddle's webhook reaches the server, usually within seconds. */
export function Welcome() {
  const [params] = useSearchParams();
  const wanted = findPlan(params.get("plan"));
  const { user, refresh } = useSession();
  const [tries, setTries] = useState(0);

  const unlocked = wanted ? ownsPlan(user?.plan, wanted.id) : Boolean(user?.member);

  useEffect(() => {
    if (unlocked || tries >= MAX_TRIES) return;
    const timer = window.setTimeout(() => {
      void refresh().then(() => setTries((n) => n + 1));
    }, POLL_MS);
    return () => window.clearTimeout(timer);
  }, [unlocked, tries, refresh]);

  if (unlocked) {
    return (
      <AuthCard
        title="You’re in. Welcome to DigProg!"
        lead={`Your ${planName(user?.plan) ?? "DigProg"} plan is active on ${user?.email}. A receipt from Paddle is in your inbox.`}
      >
        <Link to="/app/learn" className="auth-submit">
          Start learning
        </Link>
        {user?.plan === "pro-plus" && (
          <Link to="/onboarding" className="auth-secondary">
            Set up your daily launch tasks
          </Link>
        )}
      </AuthCard>
    );
  }

  if (tries >= MAX_TRIES) {
    return (
      <AuthCard
        title="Payment received, access still on its way"
        lead="This can take a few minutes. Your purchase is linked to your account, so nothing is lost."
      >
        <button type="button" className="auth-submit" onClick={() => setTries(0)}>
          Check again
        </button>
        <p className="auth-fine">
          Still waiting after 10 minutes? Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> with your Paddle receipt and
          we’ll unlock it by hand.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Finishing your purchase…" lead="Thanks! We’re unlocking your course. This usually takes a few seconds.">
      <p className="auth-wait" role="status">
        Confirming payment…
      </p>
    </AuthCard>
  );
}
