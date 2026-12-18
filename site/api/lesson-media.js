import { accounts } from "./_lib/accounts.js";
import { createMediaHandler } from "./_lib/mediaHandler.js";
import { requireSecret } from "./_lib/session.js";
import { presignGet, readText } from "./_lib/storage.js";

export default createMediaHandler({
  secret: requireSecret,
  accounts,
  presign: (key) => presignGet(key),
  readText,
  now: () => Date.now(),
});
