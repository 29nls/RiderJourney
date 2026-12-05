---
id: touringgo-2-1-1-concept-alignment
title: TouringGo 2.1.1 concept alignment for RiderJourney
category: reference
status: active
tags: [touringgo, apk, concept-parity, rea]
created: "2026-12-04T18:29:17"
updated: "2026-12-04T18:29:17"
---

<!-- compiled_truth -->
RiderJourney follows TouringGo at the level of problem categories and capability scope, not identity, assets, endpoints, or code. PRD 0 already derives the baseline from static inspection of TouringGo 2.0.2. A 4 December 2026 cross-check downloaded TouringGo 2.0.2 and 2.1.1 from APKPure and inspected the base APKs with REA.

TouringGo 2.1.1 is version 58, package com.touringgo, minSdk 26, targetSdk 36. Its base APK SHA-256 is 4a634b822660a6bc7b148aa738ca108ae02882d9919ec913b1b6626a013b5337. Package evidence id is ev_ea05c1c144d3ad781f941c9a9507b9410f857b75cc629edf317a41591c46b44a. Signature evidence id is ev_817f5ea3a6f19aa41cb59b4a2870a456f371c22e2ac70e8186a54246c4d586dd. The signing certificate is a Google Play style certificate and the v2/v3 digests match the APK.

The 2.0.2 to 2.1.1 delta does not change the concept. Class count moves 23653 to 24751 and resource count 695 to 720. Unique /api/ strings move 250 to 255. Added endpoint strings are /api/billing/my-subscriptions, /api/install-source, /api/install-source/status, /api/users/block, and /api/users/unblock. Therefore the PRD baseline stays valid and 2.1.1 serves as a cross-check, not a rewrite trigger.

Core concept parity is already present in RiderJourney: account and profile, vehicles and garage, routes and places, trip recording and history, convoy live location, chat, hazards, media, replay, albums, rewards, billing, entitlements, and admin sections. The main gaps are client exposure and operational blockers, not missing architecture. Android has no screens for voice, social or feed, communities, albums, notifications, rewards or redeem, posters or video export, music player, screen record, 3D garage, or four-language localization.

Settled alignment rules:
- Keep RiderJourney branding, code, assets, and backend. Do not copy TouringGo logos, stickers, map styles, 3D models, app ID, raw IP endpoints, or PairIP and ad tracking.
- Keep the RiderJourney 10 character Crockford Base32 invite code. TouringGo uses a 6 digit code, but lowering entropy is not required for concept parity.
- Resolve O-02 map provider and D-036 foreground service process death before beta.
- Connect Android to existing backend modules before adding new backend modules. Priority order: voice, social or feed, communities, albums, notifications.
- Keep ads, coins, and subscription disabled until business and privacy decisions are explicit.
- Treat 3D garage, music player, screen record, poster and video export, and localization as later differentiators.

Full report: docs/TOURINGGO_2_1_1_CONCEPT_ALIGNMENT.md. Evidence bundle: docs/evidence/touringgo-alignment/. Related: [[prd-baseline-provenance]].

Limits: static inspection only. No app execution, no network traffic capture, no runtime verification of pricing, capacity, UI flow, or backend behavior. DEX strings can include dead or stale code. R8 obfuscation prevents method-level logic claims.


## Timeline

- time: 2026-12-04T18:29:17
  kind: decision
  summary: "Created this page: TouringGo 2.1.1 concept alignment for RiderJourney"
  source: REA evidence ev_ea05c1c144d3ad781f941c9a9507b9410f857b75cc629edf317a41591c46b44a
  affects: [touringgo-2-1-1-concept-alignment]

- time: 2026-12-04T18:29:17
  kind: decision
  summary: "Record TouringGo 2.1.1 cross-check, parity decisions, and static-analysis limits"
  source: docs/TOURINGGO_2_1_1_CONCEPT_ALIGNMENT.md
  affects: [touringgo-2-1-1-concept-alignment]
