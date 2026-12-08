---
id: product-parity-v1
title: "Product parity: v1 scope and behavior spec"
category: decision
status: active
tags: [parity, scope, convoy, voice, trips]
created: "2026-12-08T08:29:31"
updated: "2026-12-08T08:29:31"
---

<!-- compiled_truth -->
A behavior-level parity spec for a "motorcycle convoy companion" app lives in docs/PRODUCT_PARITY.md. It was derived only from manifest/library metadata of a comparable app; no code, strings, endpoints, assets, or branding were copied and nothing was decompiled.

v1 parity scope (D-048): convoy lifecycle + live map + voice intercom + trip history. Everything else is behind default-off flags: share/media, left-behind alerts, SOS, 3-style map, 3D markers, camera/segmentation/stickers, music, screen recording, ads. Client-less backend modules stay off too (D-044).

Prerequisites not yet met for v1: convoy background-location foreground service (D-036), LiveKit credentials + Bluetooth audio verified on a device, and on-device GPS/offline tests. Confidence in "parity" is behavior-only; it is not a claim of a shipped app.


## Timeline

- time: 2026-12-08T08:29:31
  kind: decision
  summary: "Created this page: Product parity: v1 scope and behavior spec"
  source: audit follow-up 2026-12-08
  affects: [product-parity-v1]

- time: 2026-12-08T08:29:31
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [product-parity-v1]

- time: 2026-12-08T08:29:31
  kind: decision
  summary: "Recorded v1 parity scope and per-capability privacy/safety risks; deploy decision renumbered D-048 -> D-049 to free D-048 for this (D-048/D-049)"
  source: audit follow-up 2026-12-08
  affects: [product-parity-v1]
