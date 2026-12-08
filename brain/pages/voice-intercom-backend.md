---
id: voice-intercom-backend
title: Voice intercom backend on LiveKit
category: project
status: active
tags: [voice, livekit, webrtc, token]
created: "2026-12-08T09:28:05"
updated: "2026-12-08T09:28:05"
---

<!-- compiled_truth -->
Voice intercom runs on LiveKit. D-051 picks self-hosted livekit-server as the default (Apache-2.0, no licence fee; you pay infra/bandwidth); LiveKit Cloud is the optional fallback (source-cited pricing as of Nov 2026: free Build tier around 10,000 participant-minutes/month, Ship about 50 USD/mo, Scale about 500 USD/mo, participant-minute about 0.0004-0.0005 USD). The dev server is livekit/livekit-server:v1.8.0 in ops/docker-compose.dev.yml with dev-only keys; staging uses secret-manager credentials.

Backend:
- POST /v1/convoys/:id/voice/token returns a short-TTL access token. Room is derived server-side as convoy-{id}; only active members get a token; grants are limited to roomJoin + canPublish + canSubscribe (no admin, no data); identity is the internal user id.
- Per-convoy participant cap (LIVEKIT_MAX_PARTICIPANTS) via RoomService ListParticipants, and a per-user token rate limit (VOICE_TOKEN_RATE_LIMIT_PER_MINUTE).
- FEATURE_VOICE is enforced by not mounting the voice routes (providers live in VoiceProvidersModule so ConvoysModule can use VoiceService without exposing the HTTP surface; mirrors the billing split).
- On leave/kick/end the convoys service calls the voice admin to RemoveParticipant / DeleteRoom (best-effort, never blocks a membership change). The voice /leave endpoint only drops the participant; membership revocation is the convoy job.
- Secrets come only from env (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET); never in logs or the bootstrap config.

Tests (backend/src/test/voice.test.ts): stranger 404, requested-not-approved 403, cap 409, token claims (room/identity/TTL/grants), rate limit 429, leave/kick revoke, room closed on end. The LiveKit room admin is faked in tests: the Twirp client is NOT exercised (no LiveKit server in the unit environment). LiveKit webhooks are not used; if added, verify the JWT signature on the Authorization header.


## Timeline

- time: 2026-12-08T09:28:05
  kind: decision
  summary: "Created this page: Voice intercom backend on LiveKit"
  source: audit follow-up 2026-12-08
  affects: [voice-intercom-backend]

- time: 2026-12-08T09:28:05
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [voice-intercom-backend]

- time: 2026-12-08T09:28:05
  kind: decision
  summary: "D-051: LiveKit self-host default, Cloud optional; token/cap/rate-limit/cleanup implemented; feature flag enforced by non-mount. Admin client faked in tests, not run against a server"
  source: audit follow-up 2026-12-08
  affects: [voice-intercom-backend]
