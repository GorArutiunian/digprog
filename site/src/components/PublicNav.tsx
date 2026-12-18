import { Link } from "react-router-dom";
import { useSession } from "../lib/session";
import { DigProgMark } from "./DigProgMark";
import "./PublicNav.css";

export function PublicNav() {
  const { user } = useSession();
  return (
    <header className="public-nav digprog-nav">
      <div className="shell public-nav-inner">
        <Link to="/" className="brand" aria-label="DigProg home">
          <DigProgMark size={34} />
          <span className="brand-name">DigProg</span>
        </Link>
        <nav className="public-links" aria-label="Primary">
          <a href="/#curriculum">Curriculum</a>
          <a href="/#pricing">Pricing</a>
          {user ? (
            <Link to="/app/learn" className="btn btn-primary nav-login">
              My course
            </Link>
          ) : (
            <>
              <Link to="/signin" className="nav-signin">
                Sign in
              </Link>
              <Link to="/signup" className="btn btn-primary nav-login">
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
