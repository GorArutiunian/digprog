import { Resend } from "resend";

const CONTACT = "support@digprog.com";

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const SIGNATURE_TEXT = ["", "Best regards,", "DigProg Support Team", CONTACT, "digprog.com"];
const SIGNATURE_HTML = `<p style="margin:0">Best regards,<br><strong>DigProg Support Team</strong><br><em>Learn. Build. Launch.</em><br><a href="mailto:${CONTACT}" style="color:#c56a13">${CONTACT}</a> · <a href="https://digprog.com" style="color:#c56a13">digprog.com</a></p>`;

/** Throws if Resend is not configured or rejects the send. */
async function send({ to, subject, text, bodyHtml }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY is not set.");
  const resend = new Resend(key);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM || "DigProg <support@digprog.com>",
    to,
    replyTo: CONTACT,
    subject,
    text: [...text, ...SIGNATURE_TEXT].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#222">${bodyHtml}${SIGNATURE_HTML}</div>`,
  });
  if (error) throw new Error(error.message || "Resend rejected the email.");
}

export async function sendSignupCode({ to, code }) {
  await send({
    to,
    subject: `${code} is your DigProg verification code`,
    text: [
      "Hi,",
      "",
      "Enter this code on the DigProg website to finish creating your account:",
      "",
      code,
      "",
      "It works for 15 minutes. If you did not sign up for DigProg, ignore this email.",
    ],
    bodyHtml: `<p style="margin:0 0 12px">Hi,</p>
<p style="margin:0 0 16px">Enter this code on the DigProg website to finish creating your account:</p>
<p style="margin:0 0 16px;font-size:30px;font-weight:bold;letter-spacing:8px;color:#102a56">${escapeHtml(code)}</p>
<p style="margin:0 0 16px">It works for 15 minutes. If you did not sign up for DigProg, ignore this email.</p>`,
  });
}

export async function sendResetEmail({ to, link }) {
  await send({
    to,
    subject: "Reset your DigProg password",
    text: [
      "Hi,",
      "",
      "Use this link to choose a new password for your DigProg account. It works for 30 minutes, once.",
      "",
      link,
      "",
      "If you did not ask for this, ignore this email. Your password stays the same.",
    ],
    bodyHtml: `<p style="margin:0 0 12px">Hi,</p>
<p style="margin:0 0 16px">Use this link to choose a new password for your DigProg account. It works for 30 minutes, once.</p>
<p style="margin:0 0 16px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#2457E6;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px">Choose a new password</a></p>
<p style="margin:0 0 16px;color:#52627A;font-size:13px">If the button does not work, paste this link into your browser:<br>${escapeHtml(link)}</p>
<p style="margin:0 0 16px">If you did not ask for this, ignore this email. Your password stays the same.</p>`,
  });
}
