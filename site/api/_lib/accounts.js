import { neon } from "@neondatabase/serverless";

const PLAN_RANK = { basic: 1, pro: 2, "pro-plus": 3 };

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

let client = null;
function sql() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  client ??= neon(normalizeDatabaseUrl(process.env.DATABASE_URL));
  return client;
}

export function bestPlan(plans) {
  return plans.reduce((best, plan) => ((PLAN_RANK[plan] ?? 0) > (PLAN_RANK[best] ?? 0) ? plan : best), null);
}

/** Neon-backed store. Handlers receive this as `deps.accounts`; tests pass an in-memory stand-in. */
export const accounts = {
  async findUser(email) {
    const rows = await sql()`SELECT id, email, name, password_hash FROM users WHERE email = ${email} LIMIT 1`;
    return rows[0] ?? null;
  },

  async findUserById(id) {
    const rows = await sql()`SELECT id, email, name, password_hash FROM users WHERE id = ${id} LIMIT 1`;
    return rows[0] ?? null;
  },

  /** Returns null when the email is already taken. */
  async createUser({ email, name, passwordHash }) {
    const rows = await sql()`
      INSERT INTO users (email, name, password_hash)
      VALUES (${email}, ${name}, ${passwordHash})
      ON CONFLICT (email) DO NOTHING
      RETURNING id, email, name, password_hash
    `;
    return rows[0] ?? null;
  },

  /** Replaces any earlier pending sign-up for the same email. expiresAt is epoch milliseconds. */
  async savePendingSignup({ email, name, passwordHash, codeHash, expiresAt }) {
    const expires = new Date(expiresAt).toISOString();
    await sql()`
      INSERT INTO pending_signups (email, name, password_hash, code_hash, attempts, expires_at)
      VALUES (${email}, ${name}, ${passwordHash}, ${codeHash}, 0, ${expires})
      ON CONFLICT (email) DO UPDATE SET
        name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, code_hash = EXCLUDED.code_hash,
        attempts = 0, expires_at = EXCLUDED.expires_at, created_at = now()
    `;
    if (Math.random() < 0.05) await sql()`DELETE FROM pending_signups WHERE created_at < now() - interval '1 day'`;
  },

  /** Returns the pending sign-up with expiresAt in epoch milliseconds, or null. */
  async findPendingSignup(email) {
    const rows = await sql()`
      SELECT email, name, password_hash, code_hash, attempts, expires_at FROM pending_signups WHERE email = ${email}
    `;
    const row = rows[0];
    return row ? { ...row, expiresAt: new Date(row.expires_at).getTime() } : null;
  },

  async updatePendingCode(email, codeHash, expiresAt) {
    await sql()`
      UPDATE pending_signups SET code_hash = ${codeHash}, attempts = 0, expires_at = ${new Date(expiresAt).toISOString()}
      WHERE email = ${email}
    `;
  },

  async countPendingFailure(email) {
    await sql()`UPDATE pending_signups SET attempts = attempts + 1 WHERE email = ${email}`;
  },

  async deletePendingSignup(email) {
    await sql()`DELETE FROM pending_signups WHERE email = ${email}`;
  },

  async updatePassword(id, passwordHash) {
    await sql()`UPDATE users SET password_hash = ${passwordHash} WHERE id = ${id}`;
  },

  async recordAttempt(email, kind) {
    await sql()`INSERT INTO auth_attempts (email, kind) VALUES (${email}, ${kind})`;
    if (Math.random() < 0.02) await sql()`DELETE FROM auth_attempts WHERE created_at < now() - interval '2 days'`;
  },

  async countAttempts(email, kind, minutes) {
    const rows = await sql()`
      SELECT count(*)::int AS n FROM auth_attempts
      WHERE email = ${email} AND kind = ${kind} AND created_at > now() - make_interval(mins => ${minutes})
    `;
    return rows[0]?.n ?? 0;
  },

  /** A completed purchase unlocks the course. The members table grants free access (counted as Pro). */
  async entitlement(email) {
    const purchased = await sql()`
      SELECT p.plan FROM purchases p JOIN users u ON u.id = p.user_id
      WHERE u.email = ${email} AND p.status = 'completed'
    `;
    const comped = await sql()`
      SELECT 1 FROM members
      WHERE email = ${email} AND status = 'active' AND (expires_at IS NULL OR expires_at > now())
      LIMIT 1
    `;
    const plans = purchased.map((row) => row.plan);
    if (comped.length) plans.push("pro");
    return { member: plans.length > 0, plan: bestPlan(plans) };
  },

  /** Idempotent: Paddle may deliver the same event more than once. */
  async recordPurchase({ userId, transactionId, priceId, plan, amountTotal, currency }) {
    await sql()`
      INSERT INTO purchases (user_id, paddle_transaction_id, price_id, plan, amount_total, currency)
      VALUES (${userId}, ${transactionId}, ${priceId}, ${plan}, ${amountTotal}, ${currency})
      ON CONFLICT (paddle_transaction_id) DO NOTHING
    `;
  },

  async markRefunded(transactionId) {
    await sql()`UPDATE purchases SET status = 'refunded' WHERE paddle_transaction_id = ${transactionId}`;
  },
};
