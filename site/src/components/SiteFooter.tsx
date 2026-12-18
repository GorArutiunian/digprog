import { Link } from "react-router-dom";
import { DigProgMark } from "./DigProgMark";
import "./SiteFooter.css";

const CONTACT = "support@digprog.com";
const YEAR = new Date().getFullYear();

export function SiteFooter() {
  return (
    <footer className="dp-footer">
      <div className="dp-footer-inner">
        <div className="dp-footer-brand">
          <DigProgMark size={28} />
          <strong>DigProg</strong>
          <span>Learn. Build. Launch.</span>
        </div>
        <nav className="dp-footer-links" aria-label="Footer">
          <a href="/#pricing">Pricing</a>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/refunds">Refunds</Link>
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
        </nav>
        <p className="dp-footer-fine">
          Payments are processed by Paddle.com, our reseller and Merchant of Record. © {YEAR} DigProg.
        </p>
      </div>
    </footer>
  );
}
