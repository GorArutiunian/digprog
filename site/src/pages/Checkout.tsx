import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { plans } from "../data";
import { openCheckout, paddleConfigured } from "../lib/paddle";
import { SALE_ENDS_LABEL, findPlan, formatUsd, ownsPlan, paddlePriceId, planName, planPricing } from "../lib/pricing";
import { useSession } from "../lib/session";
import "./Checkout.css";

const CONTACT = "support@digprog.com";

export function Checkout() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, signOut } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const plan = findPlan(params.get("plan")) ?? plans[1];
  const pricing = planPricing(plan);
  const priceId = paddlePriceId(plan.id);
  const ready = paddleConfigured() && Boolean(priceId);
  const alreadyOwned = ownsPlan(user?.plan, plan.id);

  async function onPay() {
    if (!user || !priceId) return;
    setError("");
    setBusy(true);
    try {
      await openCheckout({
        priceId,
        email: user.email,
        userId: user.id,
        successUrl: `${window.location.origin}/welcome?plan=${plan.id}`,
        onEvent: (event) => {
          if (event.name === "checkout.closed" || event.name === "checkout.error") setBusy(false);
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "The payment form could not open. Please try again.");
      setBusy(false);
    }
  }

  async function onSwitchAccount() {
    await signOut();
    navigate(`/signin?next=${encodeURIComponent(`/checkout?plan=${plan.id}`)}`);
  }

  return (
    <div className="checkout-page atmosphere">
      <div className="checkout-shell">
        <Link to="/#pricing" className="checkout-back">
          ← Back to pricing
        </Link>
        <div className="checkout-grid">
          <section className="checkout-form">
            <p className="eyebrow">{pricing.sale ? `New Year sale · ends ${SALE_ENDS_LABEL}` : "Checkout"}</p>
            <h1 className="display">Choose your plan</h1>

            <div className="plan-options" role="radiogroup" aria-label="Plan">
              {plans.map((p) => {
                const pp = planPricing(p);
                const selected = p.id === plan.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`plan-option ${selected ? "selected" : ""}`}
                    onClick={() => setParams({ plan: p.id }, { replace: true })}
                  >
                    <span className="plan-option-name">{p.name}</span>
                    <span className="plan-option-price">
                      {pp.sale && <s>{formatUsd(pp.regular)}</s>} <strong>{formatUsd(pp.today)}</strong>
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="checkout-account">
              Signed in as <strong>{user?.email}</strong>. The purchase is saved to this account.{" "}
              <button type="button" className="linklike" onClick={onSwitchAccount}>
                Not you?
              </button>
            </p>

            {alreadyOwned && (
              <p className="checkout-owned">
                Your account already has {planName(user?.plan)}, which includes {plan.name}.{" "}
                <Link to="/app/learn">Go to the course</Link>
              </p>
            )}

            {!ready && (
              <p className="checkout-owned">
                Payments are being switched on. Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> and we’ll help you
                enroll.
              </p>
            )}

            <button className="btn btn-mint" type="button" onClick={onPay} disabled={busy || !ready || alreadyOwned}>
              {busy ? "Opening secure checkout…" : `Continue to payment · ${formatUsd(pricing.today)}`}
            </button>
            {error && (
              <p className="checkout-error" role="alert">
                {error}
              </p>
            )}
            <p className="muted-note">
              Payment is handled securely by Paddle, our reseller and Merchant of Record. You can pay by card or the
              other methods shown in the next step. One-time payment, no subscription.
            </p>
          </section>

          <aside className="order-summary">
            <h2>Order summary</h2>
            <div className="summary-line">
              <span>DigProg {plan.name}</span>
              <span>
                {pricing.sale ? <s>{formatUsd(pricing.regular)}</s> : <strong>{formatUsd(pricing.regular)}</strong>}
              </span>
            </div>
            {pricing.sale && (
              <div className="summary-line summary-discount">
                <span>New Year discount ({pricing.savedPercent}%)</span>
                <strong>−{formatUsd(pricing.saved)}</strong>
              </div>
            )}
            <ul>
              {plan.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <div className="summary-total">
              <span>Total today</span>
              <strong>{formatUsd(pricing.today)}</strong>
            </div>
            <p className="muted-note">
              Sales tax or VAT, if your country charges it, is shown before you pay. Full refund within 14 days — see
              the <Link to="/refunds">refund policy</Link>.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
