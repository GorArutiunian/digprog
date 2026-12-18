import { useState } from "react";
import { Link } from "react-router-dom";
import { PublicNav } from "../components/PublicNav";
import { SiteFooter } from "../components/SiteFooter";
import { DigProgMark } from "../components/DigProgMark";
import { curriculum, faqs, plans } from "../data";
import { SALE_ENDS_LABEL, formatUsd, planPricing, saleActive } from "../lib/pricing";
import { useSession } from "../lib/session";
import "./Landing.css";

const CONTACT = "support@digprog.com";

export function Landing() {
  const { user } = useSession();
  const [openModule, setOpenModule] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const sale = saleActive();

  const checkoutLink = (planId: string) => `/checkout?plan=${planId}`;
  const freeLessonLink = user ? "/app/learn/L001" : `/signup?next=${encodeURIComponent("/app/learn/L001")}`;

  const questions = [
    ...(sale
      ? [
          {
            q: "How long does the New Year price last?",
            a: `Until the end of ${SALE_ENDS_LABEL} (US Eastern time). Buy before then and the discounted price is what you pay — once.`,
          },
        ]
      : []),
    {
      q: "Why do I need an account?",
      a: "Your purchase is saved to your account, so you can sign in on any device and never need a code or receipt to get in. Creating one is free, and Lesson 1 is included.",
    },
    {
      q: "How does payment work?",
      a: "Checkout is run by Paddle, our reseller and Merchant of Record. Pay by card or the other methods shown; sales tax or VAT is added where your country requires it. One-time payment, no subscription.",
    },
    ...faqs,
  ];

  return (
    <div className="landing digprog-home">
      <PublicNav />

      <section className="hero">
        <div className="hero-bleed" aria-hidden>
          <div className="hero-grid" />
          <div className="hero-wash" />
        </div>

        <div className="shell hero-stage">
          <div className="hero-copy">
            <div className="hero-brand-row">
              <DigProgMark size={48} />
              <p className="brand-hero">DigProg</p>
            </div>
            <h1 className="display hero-title">
              Learn to start a real business — without the 40-hour water.
            </h1>
            <p className="hero-sub">
              ~100 short lessons, a field guide, and quizzes that make you practice.
              {sale && (
                <>
                  {" "}
                  New Year sale: <strong>save up to 30%</strong> until {SALE_ENDS_LABEL}.
                </>
              )}
            </p>
            <ul className="hero-includes">
              <li>Customer → offer → delivery framework</li>
              <li>Quizzes that force practice</li>
              <li>Personal worksheets attached</li>
            </ul>
            <p className="hero-contact">
              Questions? <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
            </p>
          </div>

          <div className="offer-card">
            <p className="eyebrow orange">{sale ? `New Year sale · ends ${SALE_ENDS_LABEL}` : "Enroll today"}</p>
            <h2>{sale ? "Save up to 30% on DigProg" : "Start learning today"}</h2>
            <ul className="offer-plans">
              {plans.map((plan) => {
                const p = planPricing(plan);
                return (
                  <li key={plan.id}>
                    <Link to={checkoutLink(plan.id)}>
                      <span>{plan.name}</span>
                      <span className="offer-price">
                        {p.sale && <s>{formatUsd(p.regular)}</s>} <strong>{formatUsd(p.today)}</strong>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link className="btn btn-offer" to={user ? checkoutLink("pro") : `/signup?next=${encodeURIComponent(checkoutLink("pro"))}`}>
              {user ? "Choose your plan" : "Create your free account"}
            </Link>
            <p className="fine-print">
              Lesson 1 is free with an account. One-time payment, 14-day refund.
            </p>
            {!user && (
              <p className="fine-print">
                Already have an account? <Link to="/signin">Sign in</Link>
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="section band" id="problem">
        <div className="shell split wide-split">
          <div>
            <p className="eyebrow">Problem</p>
            <h2 className="section-title">Most “start a business” advice wastes months.</h2>
            <p className="section-lead">
              Giant courses, brand theater, and frameworks with no buyer. DigProg starts with
              customer → offer → delivery → payment evidence.
            </p>
          </div>
          <div className="solution-panel">
            <p className="eyebrow">Solution</p>
            <h3>Short videos. Real practice. A launch loop.</h3>
            <p>Watch ~3 minutes, quiz yourself, ship one tiny move. Lesson 1 is free with an account.</p>
          </div>
        </div>
      </section>

      <section className="section" id="curriculum">
        <div className="shell">
          <div className="section-head">
            <div>
              <p className="eyebrow">Curriculum</p>
              <h2 className="section-title">About 6 hours. Built to finish.</h2>
            </div>
            <p className="section-lead tight">
              Six modules. Short lessons. Quizzes with 7–10 questions. Personal worksheets attached.
            </p>
          </div>
          <div className="curriculum-list curriculum-grid">
            {curriculum.map((item, index) => {
              const open = openModule === index;
              return (
                <button
                  key={item.module}
                  type="button"
                  className={`curriculum-item ${open ? "open" : ""}`}
                  onClick={() => setOpenModule(open ? -1 : index)}
                  aria-expanded={open}
                >
                  <div className="curriculum-head">
                    <span>{item.module}</span>
                    <strong>{item.title}</strong>
                    <em>
                      {item.lessons} lessons · {item.minutes} min
                    </em>
                  </div>
                  {open && (
                    <div className="curriculum-body">
                      Lesson → practice quiz → next unlock. Full map in the DigProg curriculum
                      package.
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section band" id="pricing">
        <div className="shell">
          <div className="section-head">
            <div>
              <p className="eyebrow">{sale ? `New Year sale · ends ${SALE_ENDS_LABEL}` : "Pricing"}</p>
              <h2 className="section-title">{sale ? "Save up to 30% this New Year" : "One payment. No subscription."}</h2>
            </div>
            <p className="section-lead tight">
              {sale
                ? `New Year prices end ${SALE_ENDS_LABEL}. Pay once — no subscription — with a 14-day refund.`
                : "Pay once — no subscription — with a 14-day refund."}
            </p>
          </div>
          <div className="pricing-grid pricing-wide">
            {plans.map((plan) => {
              const p = planPricing(plan);
              return (
                <article key={plan.id} className={`price-card ${plan.featured ? "featured" : ""}`}>
                  {plan.featured && <span className="popular">Most chosen</span>}
                  <h3>{plan.name}</h3>
                  <p className="price">
                    {formatUsd(p.today)}
                    {p.sale && <s className="price-regular">{formatUsd(p.regular)}</s>}
                  </p>
                  {p.sale && (
                    <p className="price-save">
                      New Year price · save {formatUsd(p.saved)} ({p.savedPercent}%)
                    </p>
                  )}
                  <p className="price-blurb">{plan.blurb}</p>
                  <ul>
                    {plan.features.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  <Link to={checkoutLink(plan.id)} className="btn btn-primary">
                    {plan.cta}
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="shell faq-wide">
          <div className="section-head">
            <div>
              <p className="eyebrow">FAQ</p>
              <h2 className="section-title">Straight answers.</h2>
            </div>
          </div>
          <div className="faq-list">
            {questions.map((item, index) => {
              const open = openFaq === index;
              return (
                <button
                  key={item.q}
                  type="button"
                  className={`faq-item ${open ? "open" : ""}`}
                  onClick={() => setOpenFaq(open ? null : index)}
                  aria-expanded={open}
                >
                  <span>{item.q}</span>
                  {open && <p>{item.a}</p>}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section band teaser-section">
        <div className="shell teaser teaser-wide">
          <div>
            <p className="eyebrow">Preview</p>
            <h2 className="section-title">Try Lesson 01 free.</h2>
          </div>
          <div className="teaser-row">
            <Link to={freeLessonLink}>Watch Lesson 01</Link>
            <a href="#pricing">{sale ? "See New Year prices" : "See pricing"}</a>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
