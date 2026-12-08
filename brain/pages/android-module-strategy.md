---
id: android-module-strategy
title: "Android stays a single Gradle module; multi-module is a target state"
category: decision
status: active
tags: [android, architecture, gradle]
created: "2026-12-08T07:39:52"
updated: "2026-12-08T07:40:24"
---

<!-- compiled_truth -->
Android ships as one Gradle module under android/app/. The :core:* / :feature:* layout in docs/ARCHITECTURE.md 7.1 is a target state, not an active plan. Split only when a trigger fires: build is slow enough to hurt the daily loop, developers collide on the same files, or real cross-feature reuse appears (e.g. core:maps used by two features). docs/ARCHITECTURE.md 7.1 was updated to state current reality and these triggers. Decision id D-043.


## Timeline

- time: 2026-12-08T07:39:52
  kind: decision
  summary: "Created this page: Android stays a single Gradle module; multi-module is a target state"
  source: created via brain create-page
  affects: [android-module-strategy]

- time: 2026-12-08T07:40:24
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit 2026-12-08
  affects: [android-module-strategy]
