# DigProg site

## Accounts, payments, and gated course videos

- Accounts: email + password (`/api/auth`), scrypt-hashed, 30-day session cookie, forgot/reset by email
  (Resend, 30-minute single-use link). `/app/*`, `/checkout`, `/welcome` require sign-in.
- Payments: Paddle overlay checkout, opened only for a signed-in account with `customData.user_id`.
  `/api/paddle-webhook` records `transaction.completed` in `purchases` and removes access on an approved
  full refund. Each plan has a regular and a New Year Paddle price; the site switches to regular prices
  after `SALE_ENDS_AT` in `src/lib/pricing.ts`. Archive the New Year prices in Paddle once the sale ends.
- Videos are not in git. They live in a private Cloudflare R2 bucket and are only reachable through
  short-lived signed links that `/api/lesson-media` hands to accounts with a purchase.
- Free access without paying: `members` table, managed with `scripts/members.mjs` (counts as Pro).
- Env vars: see `.env.example`.
- Offline tests: `node scripts/test-gate.mjs`

```bash
# one time
node --env-file=.env.local scripts/members.mjs migrate
node --env-file=.env.local scripts/publish-lessons.mjs --src ../course/output --dry-run
node --env-file=.env.local scripts/publish-lessons.mjs --src ../course/output   # uploads, switches lessons on

# day to day
node --env-file=.env.local scripts/members.mjs accounts      # accounts and their purchases
node --env-file=.env.local scripts/members.mjs add student@example.com "Student Name" --days 365
node --env-file=.env.local scripts/members.mjs revoke student@example.com
node --env-file=.env.local scripts/members.mjs list
```

### Paddle prices

Create (or find) the products and prices with `scripts/create-paddle-prices.mjs`; it picks sandbox or live
from the API key and prints the `VITE_PADDLE_PRICE_*` lines. Sandbox and live have different IDs.

Sandbox (created 18 Dec 2026):

```
VITE_PADDLE_ENV=sandbox
VITE_PADDLE_PRICE_BASIC=pri_01ma5397mt17q1b28dybbqv34t
VITE_PADDLE_PRICE_BASIC_NY=pri_01ma5397wxg2zdp1ah1599bx9j
VITE_PADDLE_PRICE_PRO=pri_01ma53992yh2mmcm3qjj33wwjw
VITE_PADDLE_PRICE_PRO_NY=pri_01ma5399d4qw0qwbcsy6e1ce66
VITE_PADDLE_PRICE_PRO_PLUS=pri_01ma539a4gjv7ak7bmknz0mhn7
VITE_PADDLE_PRICE_PRO_PLUS_NY=pri_01ma539adf1kerzgtj5bnt9zk2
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
