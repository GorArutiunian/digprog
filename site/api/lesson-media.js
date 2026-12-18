import { createMediaHandler } from "./_lib/mediaHandler.js";
import { isActiveMember } from "./_lib/members.js";
import { requireSecret } from "./_lib/session.js";
import { presignGet, readText } from "./_lib/storage.js";

export default createMediaHandler({
  secret: requireSecret,
  isMember: isActiveMember,
  presign: (key) => presignGet(key),
  readText,
});
