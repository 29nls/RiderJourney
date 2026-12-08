-- Phase 7: convoy roles, left-behind support, position breadcrumbs (D-050).
-- New file on purpose; 0002 is already applied in shared databases.

-- 1. Roles: add road_captain and sweeper alongside leader/co_leader/member.
ALTER TABLE convoy_members DROP CONSTRAINT IF EXISTS convoy_members_role_check;
ALTER TABLE convoy_members ADD CONSTRAINT convoy_members_role_check
  CHECK (role IN ('leader', 'co_leader', 'road_captain', 'sweeper', 'member'));

-- 2. Position breadcrumbs and last-known position in PostGIS. Redis keeps the
--    live position (TTL); this table is durable history with retention.
CREATE TABLE IF NOT EXISTS convoy_positions (
  id uuid PRIMARY KEY,
  convoy_id uuid NOT NULL REFERENCES convoys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  point geography(Point, 4326) NOT NULL,
  accuracy_m real NULL,
  heading_deg real NULL,
  speed_mps real NULL,
  recorded_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS convoy_positions_convoy_time_idx ON convoy_positions (convoy_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS convoy_positions_user_time_idx ON convoy_positions (user_id, recorded_at DESC);
-- Retention sweeps by age.
CREATE INDEX IF NOT EXISTS convoy_positions_created_idx ON convoy_positions (created_at);
