import { neon } from "@neondatabase/serverless";

export function normalizeDatabaseUrl(url) {
  const cleaned = String(url || "").replace(/^"|"$/g, "");
  try {
    const u = new URL(cleaned);
    u.searchParams.delete("channel_binding");
    return u.toString();
  } catch {
    return cleaned.replace(/([?&])channel_binding=[^&]*&?/g, "$1").replace(/[?&]$/, "");
  }
}

/** True when the email is an active, unexpired member. Fails closed on any error. */
export async function isActiveMember(email) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not set.");
  const sql = neon(normalizeDatabaseUrl(databaseUrl));
  const rows = await sql`
    SELECT 1
    FROM members
    WHERE email = ${email}
      AND status = 'active'
      AND (expires_at IS NULL OR expires_at > now())
    LIMIT 1
  `;
  return rows.length > 0;
}
