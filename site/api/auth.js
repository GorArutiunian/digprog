import { createAuthHandler } from "./_lib/authHandler.js";
import { sendLoginEmail } from "./_lib/loginEmail.js";
import { isActiveMember } from "./_lib/members.js";
import { requireSecret } from "./_lib/session.js";

export default createAuthHandler({
  secret: requireSecret,
  isMember: isActiveMember,
  sendLoginEmail,
  now: () => Date.now(),
});
