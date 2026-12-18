import { Link, useLocation } from "react-router-dom";
import { SALE_ENDS_LABEL, saleActive } from "../lib/pricing";
import "./LessonLocked.css";

/** Shown in place of a course video the account cannot watch yet. */
export function LessonLocked({ reason }: { reason: "sign_in_required" | "not_a_member" }) {
  const location = useLocation();

  if (reason === "sign_in_required") {
    return (
      <div className="lesson-locked">
        <h2>Your session ended</h2>
        <p>Sign in again to keep watching.</p>
        <Link className="lesson-locked-cta" to={`/signin?next=${encodeURIComponent(location.pathname)}`}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="lesson-locked">
      <h2>Unlock the full course</h2>
      <p>
        Lesson 1 is free. Buy a plan to watch every lesson
        {saleActive() ? ` — the New Year sale saves up to 30% until ${SALE_ENDS_LABEL}.` : "."}
      </p>
      <Link className="lesson-locked-cta" to="/checkout?plan=pro">
        See plans
      </Link>
      <p className="lesson-locked-help">
        Already bought? Purchases can take a minute to appear. Reload this page, or email{" "}
        <a href="mailto:support@digprog.com">support@digprog.com</a>.
      </p>
    </div>
  );
}
