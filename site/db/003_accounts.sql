-- Student accounts, Paddle purchases, and sign-in throttling. Emails are stored lowercase.
CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS purchases (
  id                    BIGSERIAL PRIMARY KEY,
  user_id               BIGINT NOT NULL REFERENCES users(id),
  paddle_transaction_id TEXT NOT NULL UNIQUE,
  price_id              TEXT NOT NULL,
  plan                  TEXT NOT NULL CHECK (plan IN ('basic', 'pro', 'pro-plus')),
  status                TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'refunded')),
  amount_total          TEXT,
  currency              TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS purchases_user_id_idx ON purchases (user_id);

CREATE TABLE IF NOT EXISTS auth_attempts (
  id         BIGSERIAL PRIMARY KEY,
  email      TEXT NOT NULL,
  kind       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_attempts_lookup_idx ON auth_attempts (email, kind, created_at);
