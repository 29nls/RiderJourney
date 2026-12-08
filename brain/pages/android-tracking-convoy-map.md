---
id: android-tracking-convoy-map
title: Android tracking service and convoy map
category: project
status: active
tags: [android, location, map, convoy]
created: "2026-12-08T09:59:19"
updated: "2026-12-08T09:59:19"
---

<!-- compiled_truth -->
Android :app already had auth, map, and convoy screens plus Hilt, Room, WorkManager, play-services-location, and MapLibre, and ConvoyRealtimeClient already reconnects with backoff. D-052 extends rather than replaces.

Added:
- TripTrackingService (FGS type location) now samples adaptively (moving vs idle) and the ongoing notification carries pause/resume and stop.
- domain/AdaptiveSampling, domain/Geo, domain/ConvoyConnectionTracker, domain/PermissionFlow with unit tests (app/src/test/.../domain).
- Map markers carry role and heading; the convoy screen shows the rider's own position and the distance to the leader.
- ui/LocationDisclosure composable for the two-step permission flow (foreground first, background behind disclosure).

No new dependency was added.

NOT RUN: no JDK/Android SDK in this environment, so gradle testDebugUnitTest and assembleDebug were not executed; the new unit tests are unverified. Device-only: permission dialogs, notification actions, Doze/standby, OEM background-kill, background location.

Open: wire LocationDisclosure into the map/session entry points; convoy live location over the FGS (D-036) is still not implemented (sharing runs in the ViewModel while the app is alive).


## Timeline

- time: 2026-12-08T09:59:19
  kind: decision
  summary: "Created this page: Android tracking service and convoy map"
  source: audit follow-up 2026-12-08
  affects: [android-tracking-convoy-map]

- time: 2026-12-08T09:59:19
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [android-tracking-convoy-map]

- time: 2026-12-08T09:59:19
  kind: decision
  summary: "D-052: adaptive sampling + notification pause/stop; map role/heading/stale + distance to leader; connection state machine; permission flow. Unit tests added but NOT run (no JDK/SDK)"
  source: audit follow-up 2026-12-08
  affects: [android-tracking-convoy-map]
