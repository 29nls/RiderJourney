---
id: backend-only-modules-and-flags
title: Client-less backend modules are backend-only and default-off
category: decision
status: active
tags: [backend, feature-flags, scope]
created: "2026-12-08T07:39:53"
updated: "2026-12-08T08:55:40"
---

<!-- compiled_truth -->
Client v1 covers only the core loop: login, record/view journey, map. The social (feed), communities, posts, rewards, and billing modules stay backend-only and default-off; new feature work is frozen for them.

Enforcement is real for all five: flags live in backend/src/config/features.ts (loadFeatureFlags) and a module whose flag is off is NOT mounted by AppModule.register(), so its routes return the router-level 404 (backend/src/test/features.test.ts asserts 404 when off and non-404 when on). GET /v1/config/bootstrap mirrors the same flags.

convoy stays on as the documented exception (D-044) because the client needs it; its location-sharing authz/privacy deserves the same scrutiny. Realtime position authz is covered by phase2 tests: strangers and left members get 404 on positions, and a payload claiming another userId is stored under the ticket holder's id.

When a client is built the order is: posts/social, then communities, then rewards, then billing.


## Timeline

- time: 2026-12-08T07:39:53
  kind: decision
  summary: "Created this page: Client-less backend modules are backend-only and default-off"
  source: created via brain create-page
  affects: [backend-only-modules-and-flags]

- time: 2026-12-08T07:40:24
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit 2026-12-08
  affects: [backend-only-modules-and-flags]

- time: 2026-12-08T07:57:06
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [backend-only-modules-and-flags]

- time: 2026-12-08T07:57:06
  kind: decision
  summary: "Flags now enforced by not mounting the module (404), starting with billing and rewards; convoy recorded as the D-044 exception"
  source: audit follow-up 2026-12-08
  affects: [backend-only-modules-and-flags]

- time: 2026-12-08T08:24:55
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [backend-only-modules-and-flags]

- time: 2026-12-08T08:40:42
  kind: evidence
  summary: "Enforcement leak found by test: AdminModule (always mounted) imported BillingModule, so billing routes stayed mounted with the flag off. Split billing into BillingProvidersModule (no controllers, used by admin) and BillingModule (controllers, gated). Gated module tests now green."
  source: audit follow-up 2026-12-08
  affects: [backend-only-modules-and-flags]

- time: 2026-12-08T08:55:40
  kind: note
  summary: "Convoy realtime extended (D-050): roles road_captain/sweeper, left-behind, PostGIS breadcrumbs, Redis pub/sub fan-out; authz tests added"
  source: audit follow-up 2026-12-08
  affects: [backend-only-modules-and-flags]
