import { Link, useSearchParams } from "react-router-dom";
import { MemberSignIn } from "../components/MemberSignIn";
import "../components/MemberSignIn.css";

export function SignIn() {
  const [params] = useSearchParams();
  const error = params.get("error");
  const reason = error === "expired" ? "expired" : error === "notmember" ? "not_a_member" : "sign_in_required";

  return (
    <main className="signin-page">
      <div className="signin-page-card">
        <Link to="/" className="member-signin-back">
          ← DigProg home
        </Link>
        <MemberSignIn reason={reason} />
      </div>
    </main>
  );
}
