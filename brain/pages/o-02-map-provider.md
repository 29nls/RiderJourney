# o-02-map-provider

category: project
tags: [riderjourney, maps, o-02, stadia, maplibre]

O-02 evaluation is recorded in `docs/MAP_PROVIDER_DECISION.md`. Recommendation: MapLibre Native renderer (D-007) with a single Stadia Maps API key for tiles and autocomplete, using `motor_scooter` costing for routing. Starter is `$20/month` with 1,000,000 credits; extra credits `$0.03/1000`. Free is non-commercial only.

Open gates before production: owner approval, real API key, runtime verification, route-result storage clarification, and geocoding result storage (permanent storage requires Standard or higher). No live API call was made and no key was stored. Endpoint for autocomplete is `/geocoding/v2/autocomplete`, corrected from `/geocoding/v2`.

Backend verification after correction: `npm test` → 121 tests, 97 pass, 0 fail, 24 skipped; Stadia target 3/3 pass.
