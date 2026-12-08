-- Trips: explicit sharing, simplified track, waypoints; convoy push opt-out.
ALTER TABLE trips ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'private'
  CHECK (visibility IN ('private', 'shared'));
ALTER TABLE trips ADD COLUMN IF NOT EXISTS track_simplified jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS track_epsilon_m integer NOT NULL DEFAULT 25;

-- Trip waypoints: a note and an optional photo through the media pipeline.
CREATE TABLE IF NOT EXISTS trip_waypoints (
  id uuid PRIMARY KEY,
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seq integer NOT NULL CHECK (seq >= 0),
  note varchar(280) NULL,
  media_id uuid NULL REFERENCES media_assets(id) ON DELETE SET NULL,
  lat double precision NULL,
  lng double precision NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trip_id, seq)
);
CREATE INDEX IF NOT EXISTS trip_waypoints_trip_idx ON trip_waypoints (trip_id, seq);

-- Convoy push notifications opt-out.
ALTER TABLE notification_preferences ADD COLUMN IF NOT EXISTS convoy boolean NOT NULL DEFAULT true;

-- The notifications.kind CHECK predates convoy kinds; widen it.
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_kind_check
  CHECK (kind IN ('follow', 'follow_request', 'follow_accepted', 'like', 'comment', 'mention', 'save', 'hazard_nearby',
                  'convoy_invite', 'convoy_started', 'convoy_ended', 'convoy_member_behind'));