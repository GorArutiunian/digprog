import { Link } from "react-router-dom";
import { planName } from "../lib/pricing";
import { useSession } from "../lib/session";
import "./Profile.css";

export function Profile() {
  const { user } = useSession();
  const plan = planName(user?.plan);
  return (
    <div className="profile member-grid">
      <section className="panel">
        <h2>Public profile</h2>
        <div className="profile-head">
          <div className="avatar" aria-hidden />
          <div>
            <strong>Alex Rivera</strong>
            <p className="muted">Local services · DigProg Pro</p>
          </div>
        </div>
        <p>
          Building a neighborhood handyman lead offer. Sharing weekly wins in #accountability.
        </p>
      </section>

      <section className="panel">
        <h2>Affiliate / referral</h2>
        <div className="stat-row">
          <div>
            <strong>18</strong>
            <span>Clicks</span>
          </div>
          <div>
            <strong>3</strong>
            <span>Signups</span>
          </div>
          <div>
            <strong>$96</strong>
            <span>Est. payout</span>
          </div>
        </div>
        <label className="ref-link">
          Your link
          <input readOnly value="https://digprog.mock/r/alex" />
        </label>
      </section>

      <section className="panel billing-panel">
        <h2>Account & billing</h2>
        <div className="billing-row">
          <div>
            <strong>Email</strong>
            <p className="muted">{user?.email}</p>
          </div>
          <Link to="/forgot-password" className="btn btn-ghost-light">
            Change password
          </Link>
        </div>
        <div className="billing-row">
          <div>
            <strong>Plan</strong>
            <p className="muted">
              {plan ? `${plan} · one-time purchase, no renewals` : "No plan yet — Lesson 1 is free"}
            </p>
          </div>
          {user?.plan !== "pro-plus" && (
            <Link to={`/checkout?plan=${plan ? "pro-plus" : "pro"}`} className="btn btn-ghost-light">
              {plan ? "Upgrade" : "See plans"}
            </Link>
          )}
        </div>
        <p className="muted">
          Receipts and refunds come from Paddle, our payment provider. Questions:{" "}
          <a href="mailto:support@digprog.com">support@digprog.com</a>
        </p>
      </section>
    </div>
  );
}
