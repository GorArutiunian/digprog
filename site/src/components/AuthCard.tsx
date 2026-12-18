import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { DigProgMark } from "./DigProgMark";
import "../pages/Auth.css";

export function AuthCard({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-brand" aria-label="DigProg home">
          <DigProgMark size={30} />
          DigProg
        </Link>
        <h1>{title}</h1>
        {lead && <p className="auth-lead">{lead}</p>}
        {children}
      </div>
    </main>
  );
}
