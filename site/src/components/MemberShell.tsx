import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { planName } from "../lib/pricing";
import { useSession } from "../lib/session";
import { DigProgMark } from "./DigProgMark";
import "./MemberShell.css";

const links = [
  { to: "/app", end: true, label: "Dashboard" },
  { to: "/app/learn", label: "Learn" },
  { to: "/app/classroom", label: "L01 demo" },
  { to: "/app/tools", label: "Tools" },
  { to: "/app/community", label: "Community" },
  { to: "/app/live", label: "Live" },
  { to: "/app/profile", label: "Profile" },
];

export function MemberShell() {
  const { user, signOut } = useSession();
  const navigate = useNavigate();
  const plan = planName(user?.plan);

  async function onSignOut() {
    await signOut();
    navigate("/", { replace: true });
  }

  return (
    <div className="member-shell">
      <aside className="member-side">
        <Link to="/" className="member-brand">
          <DigProgMark size={32} />
          <div>
            <strong>DigProg</strong>
            <p>{plan ? "Member" : "Free account"}</p>
          </div>
        </Link>
        <nav className="member-nav" aria-label="Member">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => (isActive ? "active" : undefined)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="member-plan-chip">
          <span>Plan</span>
          <strong>{plan ?? "No plan yet"}</strong>
          {!plan && (
            <Link to="/checkout?plan=pro" className="member-upgrade">
              Unlock the full course
            </Link>
          )}
        </div>
      </aside>
      <div className="member-main">
        <header className="member-top">
          <div>
            <p className="member-hello">{user?.name ? `Hi, ${user.name}` : user?.email}</p>
            <h1>Learn · practice · ship</h1>
          </div>
          <div className="member-top-meta">
            {!plan && (
              <Link to="/checkout?plan=pro" className="btn btn-mint">
                Get full access
              </Link>
            )}
            <button type="button" className="btn btn-ghost-light" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </header>
        <Outlet />
      </div>
    </div>
  );
}
