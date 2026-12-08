---
id: trips-and-convoy-push
title: Trip history RDP/sharing/waypoints and convoy push
category: project
status: active
tags: [trips, rdp, postgis, fcm, notifications]
created: "2026-12-08T11:09:05"
updated: "2026-12-08T11:09:05"
---

<!-- compiled_truth -->
D-054. Trips: raw points stay in PostGIS; on finish the track is simplified with Ramer-Douglas-Peucker (epsilon 25 m) into trips.track_simplified (migration 0016). Trip waypoints carry a note and an optional photo, and the photo must be the caller's own media_assets row with status ready (media/ClamAV pipeline). Trips are private by default (trips.visibility='private'); sharing is explicit via PATCH /v1/trips/:id/sharing with a recipient list, and an unlisted viewer gets 404 while a listed viewer can read the trip and its points.

FCM: the token registration endpoint already existed (POST /v1/me/push-devices). New convoy push covers invite (join request to the leader), started, ended, and member-left-behind, with a per-user opt-out (notification_preferences.convoy) and NO location in any push payload - only ids and distance. The notifications.kind CHECK was widened in 0016.

Tests: backend/src/test/rdp.test.ts (RDP) and trips_push.test.ts (sharing privacy, waypoint media rejection, RDP track stored on finish, convoy_started push without lat/lng, opt-out suppression). FCM delivery itself is still best-effort/unconfigured without FCM_SERVER_KEY, so real delivery is NOT verified.

Out of scope, still off: stickers/share cards, music player, screen recording, ads, SOS.


## Timeline

- time: 2026-12-08T11:09:05
  kind: decision
  summary: "Created this page: Trip history RDP/sharing/waypoints and convoy push"
  source: audit follow-up 2026-12-08
  affects: [trips-and-convoy-push]

- time: 2026-12-08T11:09:05
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [trips-and-convoy-push]
