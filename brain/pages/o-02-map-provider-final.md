---
id: o-02-map-provider-final
title: "O-02 closed: MapLibre + Stadia Maps"
category: decision
status: active
tags: [maps, o-02, stadia, maplibre]
created: "2026-12-08T07:40:24"
updated: "2026-12-08T07:40:24"
---

<!-- compiled_truth -->
O-02 is closed (D-042). Production map stack: MapLibre Native renderer in the client (D-007) + Stadia Maps for tiles, geocoding, and routing (routing on Valhalla, open-source, self-hostable if cost rises). The adapter + fixture seam in backend/src/providers/ stays final and is what test/CI use.

Adapter requirement: handle HTTP 429 explicitly. When quota is exhausted Stadia does not auto-bill (unless opted in) and returns 429 until the next billing cycle, so the adapter must cache/fall back rather than treat it as plain PROVIDER_UNAVAILABLE. Not yet implemented. Current Stadia adapters (stadia-geocoding.provider.ts, stadia-routing.provider.ts) map every non-ok to PROVIDER_UNAVAILABLE.

Remaining before signing: real API key and runtime verification, geocoding/routing quality tests on real target-area routes, and route/geocoding result storage licensing. Prices (evaluation): Starter $20/month, 1,000,000 credits; extra credits $0.03/1000; free tier non-commercial only. Autocomplete endpoint /geocoding/v2/autocomplete. Evaluation detail: docs/MAP_PROVIDER_DECISION.md.


## Timeline

- time: 2026-12-08T07:40:24
  kind: decision
  summary: "Created this page: O-02 closed: MapLibre + Stadia Maps"
  source: audit 2026-12-08
  affects: [o-02-map-provider-final]

- time: 2026-12-08T07:40:24
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit 2026-12-08
  affects: [o-02-map-provider-final]
