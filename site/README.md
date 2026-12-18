# DigProg site

## Gated course videos

Videos are not in git. They live in a private Cloudflare R2 bucket and are only reachable through
short-lived signed links that `/api/lesson-media` hands to signed-in members.

- Members: `members` table in Neon (`db/002_members.sql`). Manage with `scripts/members.mjs`.
- Sign-in: emailed one-click link (`/api/auth`), 15 minutes, then a 30-day cookie. No passwords.
- Env vars: see `.env.example` (`SESSION_SECRET`, `SITE_URL`, `R2_*`, `DATABASE_URL`, `RESEND_*`).
- Offline tests: `node scripts/test-gate.mjs`

```bash
# one time
node --env-file=.env.local scripts/members.mjs migrate
node --env-file=.env.local scripts/publish-lessons.mjs --src ../course/output --dry-run
node --env-file=.env.local scripts/publish-lessons.mjs --src ../course/output   # uploads, switches lessons on

# day to day
node --env-file=.env.local scripts/members.mjs add student@example.com "Student Name" --days 365
node --env-file=.env.local scripts/members.mjs revoke student@example.com
node --env-file=.env.local scripts/members.mjs list
```

A lesson whose `videoSrc` starts with `/` is a public file shipped with the site (the L001 demo).
Any other `videoSrc` is an R2 key and goes through the gate.

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
