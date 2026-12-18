// Manage who can watch the course videos.
//   node --env-file=.env.local scripts/members.mjs migrate
//   node --env-file=.env.local scripts/members.mjs list
//   node --env-file=.env.local scripts/members.mjs add student@example.com "Student Name" [--days 365]
//   node --env-file=.env.local scripts/members.mjs revoke student@example.com
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeDatabaseUrl } from "../api/_lib/members.js";
import { normalizeEmail } from "../api/_lib/session.js";

const [command, ...rest] = process.argv.slice(2);
const daysIndex = rest.indexOf("--days");
const days = daysIndex === -1 ? null : Number(rest[daysIndex + 1]);
const positional = rest.filter((_, i) => daysIndex === -1 || (i !== daysIndex && i !== daysIndex + 1));

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Run with: node --env-file=.env.local scripts/members.mjs ...");
  process.exit(1);
}
const sql = neon(normalizeDatabaseUrl(process.env.DATABASE_URL));

if (command === "migrate") {
  const file = resolve(fileURLToPath(import.meta.url), "../../db/002_members.sql");
  await sql.query(readFileSync(file, "utf8"));
  console.log("members table is ready");
} else if (command === "list") {
  const rows = await sql`SELECT email, name, status, expires_at FROM members ORDER BY created_at`;
  if (!rows.length) console.log("no members yet");
  for (const r of rows) {
    console.log(`${r.status.padEnd(8)} ${r.email}${r.name ? `  (${r.name})` : ""}${r.expires_at ? `  until ${new Date(r.expires_at).toISOString().slice(0, 10)}` : ""}`);
  }
} else if (command === "add") {
  const email = normalizeEmail(positional[0]);
  if (!email) {
    console.error("Give a valid email address.");
    process.exit(1);
  }
  const name = positional[1] || null;
  if (days !== null && (!Number.isFinite(days) || days <= 0)) {
    console.error("--days must be a positive number.");
    process.exit(1);
  }
  await sql`
    INSERT INTO members (email, name, status, expires_at)
    VALUES (${email}, ${name}, 'active', ${days ? new Date(Date.now() + days * 86400000).toISOString() : null})
    ON CONFLICT (email) DO UPDATE
      SET status = 'active', name = COALESCE(EXCLUDED.name, members.name), expires_at = EXCLUDED.expires_at
  `;
  console.log(`added ${email}${days ? ` for ${days} days` : ""}`);
} else if (command === "revoke") {
  const email = normalizeEmail(positional[0]);
  if (!email) {
    console.error("Give a valid email address.");
    process.exit(1);
  }
  const rows = await sql`UPDATE members SET status = 'revoked' WHERE email = ${email} RETURNING email`;
  console.log(rows.length ? `revoked ${email}` : `${email} was not a member`);
} else {
  console.error("Commands: migrate | list | add <email> [name] [--days N] | revoke <email>");
  process.exit(1);
}
