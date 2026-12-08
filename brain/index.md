# Brain Index

_Auto-generated. Last updated 2026-12-08T04:09:05.300Z._

- [android-module-strategy](pages/android-module-strategy.md) — category: decision | tags: [android, architecture, gradle] | Android ships as one Gradle module under android/app/.
- [android-tracking-convoy-map](pages/android-tracking-convoy-map.md) — category: project | tags: [android, location, map, convoy] | Android :app already had auth, map, and convoy screens plus Hilt, Room, WorkManager, play-services-location, and MapLibre, and ConvoyRealtim
- [android-voice-intercom](pages/android-voice-intercom.md) — category: project | tags: [android, voice, livekit, foreground-service] | Android voice intercom (D-053) uses the LiveKit Android SDK inside VoiceForegroundService (foregroundServiceType microphone), started only f
- [auth-mode-prod](pages/auth-mode-prod.md) — category: decision | tags: [auth, oidc, security, firebase] | AUTH_MODE=local is dev/test only; production uses OIDC (D-006), initial IdP Firebase Auth.
- [backend-only-modules-and-flags](pages/backend-only-modules-and-flags.md) — category: decision | tags: [backend, feature-flags, scope] | Client v1 covers only the core loop: login, record/view journey, map. The social (feed), communities, posts, rewards, and billing modules st
- [community-api-baseline](pages/community-api-baseline.md) — category: project | tags: [community, api, authorization] | Minimal community API exists so community audiences and albums can be used without manual database fixtures.
- [convoy-realtime-backend](pages/convoy-realtime-backend.md) — category: project | tags: [convoy, realtime, websocket, postgis] | The convoy realtime backend was extended, not rewritten. Existing: create/join by code/leave/kick/end, server-side capacity, one-time WS tic
- [o-02-map-provider-final](pages/o-02-map-provider-final.md) — category: decision | tags: [maps, o-02, stadia, maplibre] | O-02 is closed (D-042).
- [o-02-map-provider](pages/o-02-map-provider.md) — category: ? | status: ? | (untitled)
- [ops-compose-home](pages/ops-compose-home.md) — category: decision | tags: [ops, infra, docker, dev] | The infra/ directory is dropped from the docs. ops/ plus the inline CI services in .github/workflows/ci.yml are the single home for orchestr
- [phase-2-convoy-realtime](pages/phase-2-convoy-realtime.md) — category: project | tags: [phase-2, convoy, realtime, security] | Phase 2 implements CNV-01..CNV-08 only. Chat, voice, hazard, billing, push, admin, and Android invite deep links remain out of scope.
- [phase-6-4-media-reliability](pages/phase-6-4-media-reliability.md) — category: decision | tags: [media, moderation, clamav, ops] | Media lifecycle now has four durable rules. (1) A row in 'deleting' is recovered by HEAD, never returned to 'ready': if bytes exist the job
- [phase-6-5-3-media-e2e-ci-closure](pages/phase-6-5-3-media-e2e-ci-closure.md) — category: decision | tags: [ci, media, android, clamav, scanning] | Job `android-emulator` (API 34 & 36) di `.github/workflows/ci.yml` menjalankan
- [prd-baseline-provenance](pages/prd-baseline-provenance.md) — category: reference | tags: [prd, baseline, provenance, readme, toolkit, capacity, unverified] | ---
- [product-parity-v1](pages/product-parity-v1.md) — category: decision | tags: [parity, scope, convoy, voice, trips] | A behavior-level parity spec for a "motorcycle convoy companion" app lives in docs/PRODUCT_PARITY.md. It was derived only from manifest/libr
- [touringgo-2-1-1-concept-alignment](pages/touringgo-2-1-1-concept-alignment.md) — category: reference | tags: [touringgo, apk, concept-parity, rea] | RiderJourney follows TouringGo at the level of problem categories and capability scope, not identity, assets, endpoints, or code. PRD 0 alre
- [trips-and-convoy-push](pages/trips-and-convoy-push.md) — category: project | tags: [trips, rdp, postgis, fcm, notifications] | D-054. Trips: raw points stay in PostGIS; on finish the track is simplified with Ramer-Douglas-Peucker (epsilon 25 m) into trips.track_simpl
- [voice-intercom-backend](pages/voice-intercom-backend.md) — category: project | tags: [voice, livekit, webrtc, token] | Voice intercom runs on LiveKit. D-051 picks self-hosted livekit-server as the default (Apache-2.0, no licence fee; you pay infra/bandwidth);
- [voice-room-android-slice](pages/voice-room-android-slice.md) — category: project | tags: [riderjourney, android, voice, convoy, tdd] | LiveKit audio and microphone permission are now wired into the Android voice-room slice.
