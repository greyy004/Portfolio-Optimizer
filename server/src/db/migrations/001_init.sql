-- Initial schema, per docs/optimizer-architecture.md §2. No ORM — plain SQL, run once via
-- server/src/db/migrate.js, consistent with the rest of the server's direct `pg` usage.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The bundled asset universe. Reference data, not user-owned — loaded once by the seed script,
-- read-only at runtime.
CREATE TABLE IF NOT EXISTS assets (
  id SERIAL PRIMARY KEY,
  ticker TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sector TEXT NOT NULL
);

-- Bundled historical daily closes. One row per asset per trading day, static/read-only at
-- runtime (live market data is explicitly out of scope — plan.md FR-10).
CREATE TABLE IF NOT EXISTS price_series (
  id BIGSERIAL PRIMARY KEY,
  asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  price_date DATE NOT NULL,
  close_price NUMERIC NOT NULL,
  UNIQUE (asset_id, price_date)
);
CREATE INDEX IF NOT EXISTS price_series_asset_date_idx ON price_series (asset_id, price_date);

-- A saved computation. Belongs to exactly one user — guest computes never create a row here
-- at all (see docs/optimizer-architecture.md §2.1: "guest compute has no row anywhere").
CREATE TABLE IF NOT EXISTS scenarios (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  lookback_window TEXT NOT NULL,
  risk_free_rate NUMERIC NOT NULL,
  -- target_mode/target_value together describe what the user asked for when they saved this
  -- scenario: either a numeric target return, or a Conservative/Balanced/Aggressive enum.
  -- target_value is stored as text for both cases and parsed by the application layer, rather
  -- than splitting into two nullable columns for a choice this small.
  target_mode TEXT NOT NULL CHECK (target_mode IN ('targetReturn', 'riskTolerance')),
  target_value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Normalized join table (not a text[]/JSONB array column) so a stale or mistyped ticker is
-- caught by the foreign key, and scenarios are queryable by asset membership directly.
CREATE TABLE IF NOT EXISTS scenario_assets (
  scenario_id INTEGER NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  PRIMARY KEY (scenario_id, asset_id)
);

-- The already-computed frontier curve for a saved scenario, persisted so revisiting it never
-- requires recomputation (the solver is iterative, so separate runs could converge to
-- marginally different weights — persisting guarantees a user sees exactly what they saved).
CREATE TABLE IF NOT EXISTS frontier_points (
  id BIGSERIAL PRIMARY KEY,
  scenario_id INTEGER NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  seq_index INTEGER,
  ret NUMERIC NOT NULL,
  risk NUMERIC NOT NULL,
  weights JSONB NOT NULL,
  is_tangency BOOLEAN NOT NULL DEFAULT false,
  is_recommended BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS frontier_points_scenario_idx ON frontier_points (scenario_id);
