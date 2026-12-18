import { accounts } from "./_lib/accounts.js";
import { createAuthHandler } from "./_lib/authHandler.js";
import { sendResetEmail, sendSignupCode } from "./_lib/emails.js";
import { hashPassword, verifyPassword } from "./_lib/passwords.js";
import { requireSecret } from "./_lib/session.js";

export default createAuthHandler({
  secret: requireSecret,
  accounts,
  hashPassword,
  verifyPassword,
  sendResetEmail,
  sendSignupCode,
  now: () => Date.now(),
});
