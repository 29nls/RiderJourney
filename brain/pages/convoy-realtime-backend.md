---
id: convoy-realtime-backend
title: Convoy realtime backend and authz tests
category: project
status: active
tags: [convoy, realtime, websocket, postgis]
created: "2026-12-08T08:55:39"
updated: "2026-12-08T08:55:40"
---

<!-- compiled_truth -->
The convoy realtime backend was extended, not rewritten. Existing: create/join by code/leave/kick/end, server-side capacity, one-time WS ticket, 1/s position rate limit, sharing consent + toggle, presence/stale, sinceSeq replay.

Added (D-050):
- Roles road_captain and sweeper (migration 0015 extends the role check; leader/co_leader still manage).
- Left-behind detection server-side in the gateway: distance from leader held for a configurable duration (CONVOY_BEHIND_DISTANCE_M, CONVOY_BEHIND_SECONDS) emits convoy.member.behind, and a clear event when the gap closes.
- PostGIS breadcrumbs in convoy_positions, sampled every CONVOY_BREADCRUMB_INTERVAL_SECONDS, retention CONVOY_BREADCRUMB_RETENTION_DAYS via the retention job. Live position stays in Redis.
- Cross-instance fan-out over Redis pub/sub (rj:convoy:bus); the origin instance does not re-deliver to its own clients.

Transport stays WebSocket with a one-time ticket behind AuthGuard (OIDC in production); identity and room come from the ticket, never the payload. Tests in backend/src/test/convoy-realtime.test.ts.

Not done: device tests (convoy background-location FGS still open, D-036), voice intercom, client UI.


## Timeline

- time: 2026-12-08T08:55:39
  kind: decision
  summary: "Created this page: Convoy realtime backend and authz tests"
  source: audit follow-up 2026-12-08
  affects: [convoy-realtime-backend]

- time: 2026-12-08T08:55:40
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [convoy-realtime-backend]
