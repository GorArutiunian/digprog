import type { ReactNode } from "react";
import { PublicNav } from "../components/PublicNav";
import { SiteFooter } from "../components/SiteFooter";
import "./Legal.css";

const UPDATED = "18 December 2026";
const CONTACT = "support@digprog.com";
const Mail = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="legal-page">
      <PublicNav />
      <main className="legal-main">
        <h1>{title}</h1>
        <p className="legal-updated">Last updated: {UPDATED}</p>
        <div className="legal-card">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function Terms() {
  return (
    <LegalPage title="Terms of use">
      <h2>1. Agreement</h2>
      <p>
        By creating an account, buying a plan, or using DigProg’s website, lessons, quizzes, and related materials
        (“Services”), you agree to these Terms. If you do not agree, do not use the Services.
      </p>
      <h2>2. What DigProg is</h2>
      <p>
        DigProg provides educational content about starting a business. DigProg does not guarantee income, customers,
        or specific results. Examples are instructional, not promises.
      </p>
      <h2>3. Accounts</h2>
      <p>
        You need an account to buy a plan and watch the course. Keep your password private; you are responsible for
        activity on your account. One account is for one person — do not share access or resell it.
      </p>
      <h2>4. Purchases and prices</h2>
      <p>
        Plans are a one-time payment for access to the course content included in that plan; there is no
        subscription. Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of
        Record for all our orders. Paddle provides all customer service inquiries and handles returns. Prices are
        shown in US dollars; sales tax or VAT may be added at checkout depending on your country. Sale prices, such as
        the New Year discount, apply only to orders completed before the stated end date.
      </p>
      <h2>5. Refunds</h2>
      <p>
        You can ask for a full refund within 14 days of purchase. See the <a href="/refunds">refund policy</a>. A
        refunded purchase removes access to the paid course content.
      </p>
      <h2>6. Acceptable use</h2>
      <ul>
        <li>No downloading, recording, or redistributing course videos</li>
        <li>No scraping, cheating systems, or attempts to bypass access controls</li>
        <li>No uploading illegal, harassing, or infringing content</li>
        <li>No impersonating DigProg staff or inventing false student results</li>
      </ul>
      <h2>7. Intellectual property</h2>
      <p>
        DigProg branding, lessons, quizzes, and site design are owned by DigProg or its licensors. Buying a plan gives
        you a personal, non-transferable license to view the content; it does not transfer ownership.
      </p>
      <h2>8. AI notice</h2>
      <p>
        Marketing videos may use AI-generated presenters. DigProg will not present AI avatars as real enrolled
        students.
      </p>
      <h2>9. Disclaimer</h2>
      <p>
        Services are provided “as is.” To the fullest extent allowed by law, DigProg disclaims warranties of
        merchantability, fitness for a particular purpose, and non-infringement.
      </p>
      <h2>10. Limitation of liability</h2>
      <p>
        DigProg is not liable for indirect, incidental, or consequential damages arising from use of the Services.
        Total liability is limited to the amount you paid for DigProg in the prior 12 months.
      </p>
      <h2>11. Changes</h2>
      <p>
        We may update these Terms. Continued use after changes means you accept the updated Terms. Material changes
        will be dated at the top of this page.
      </p>
      <h2>12. Contact</h2>
      <p>
        Questions: <Mail />
      </p>
    </LegalPage>
  );
}

export function Privacy() {
  return (
    <LegalPage title="Privacy policy">
      <h2>1. Who we are</h2>
      <p>
        DigProg (“we”) operates digprog.com and its course tools. Contact: <Mail />.
      </p>
      <h2>2. Data we collect</h2>
      <ul>
        <li>
          <strong>Account:</strong> email, optional name, and a securely hashed password (we never store or see your
          password itself)
        </li>
        <li>
          <strong>Purchases:</strong> which plan you bought, the amount, and Paddle’s transaction reference. Card and
          payment details are collected by Paddle, not by us.
        </li>
        <li>
          <strong>Course progress:</strong> lesson completion and quiz scores, stored in your browser
        </li>
        <li>
          <strong>Support:</strong> messages you send us
        </li>
        <li>
          <strong>Technical:</strong> standard server logs from our hosting provider, and a sign-in cookie that keeps
          you signed in
        </li>
      </ul>
      <h2>3. How we use data</h2>
      <ul>
        <li>Create and secure your account, including password-reset emails</li>
        <li>Give you access to the plan you bought</li>
        <li>Respond to support requests</li>
        <li>Improve DigProg</li>
      </ul>
      <h2>4. Processors</h2>
      <p>
        We use Vercel (hosting), Neon (database), Cloudflare (video storage), Resend (email), and Paddle (payments,
        as Merchant of Record). Each processes data only to provide its service to us.
      </p>
      <h2>5. Sharing</h2>
      <p>We do not sell your personal data. We share it only with the processors above, or when required by law.</p>
      <h2>6. Retention</h2>
      <p>
        We keep account and purchase records while your account exists and as long as tax and accounting rules
        require. Browser progress can be cleared by clearing site data.
      </p>
      <h2>7. Your choices</h2>
      <p>
        Email <Mail /> to access, correct, or delete your data, or to close your account.
      </p>
      <h2>8. Children</h2>
      <p>DigProg is for adults. Do not use the Services if you are under 16.</p>
      <h2>9. Changes</h2>
      <p>We may update this policy; the date above will change when we do.</p>
    </LegalPage>
  );
}

export function Refunds() {
  return (
    <LegalPage title="Refund policy">
      <h2>14-day refund</h2>
      <p>
        If DigProg isn’t right for you, you can get a full refund within 14 days of your purchase, no questions asked.
      </p>
      <h2>How to ask</h2>
      <p>
        Email <Mail /> from your account email, or reply to your Paddle receipt. You can also request a refund
        directly at <a href="https://paddle.net">paddle.net</a>, using the email you paid with.
      </p>
      <h2>What happens next</h2>
      <p>
        Paddle, our reseller and Merchant of Record, returns the money to your original payment method. It usually
        appears within 5–10 business days, depending on your bank. Access to the paid course content ends when the
        refund is processed.
      </p>
    </LegalPage>
  );
}
