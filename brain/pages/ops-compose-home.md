---
id: ops-compose-home
title: "No infra/ directory; ops/ plus CI services are the only operational home"
category: decision
status: active
tags: [ops, infra, docker, dev]
created: "2026-12-08T07:39:53"
updated: "2026-12-08T08:29:31"
---

<!-- compiled_truth -->
The infra/ directory is dropped from the docs. ops/ plus the inline CI services in .github/workflows/ci.yml are the single home for orchestration. Local dev gets one command to start Postgres/PostGIS, Redis, and ClamAV via ops/docker-compose.dev.yml, with image tags pinned to match CI (postgis 16-3.4, clamav 1.4.7-debian). Decision id D-045.


## Timeline

- time: 2026-12-08T07:39:53
  kind: decision
  summary: "Created this page: No infra/ directory; ops/ plus CI services are the only operational home"
  source: created via brain create-page
  affects: [ops-compose-home]

- time: 2026-12-08T07:40:24
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit 2026-12-08
  affects: [ops-compose-home]

- time: 2026-12-08T08:24:55
  kind: decision
  summary: "Added backend/Dockerfile (node:24-slim, non-root, NODE_ENV=production) and a CI compose-smoke job running ops/docker-compose.dev.yml up -d --wait; OpenAPI drift check in CI (D-048)"
  source: audit follow-up 2026-12-08
  affects: [ops-compose-home]

- time: 2026-12-08T08:29:31
  kind: note
  summary: "Id correction: the deploy artifact decision became D-049; D-048 is now the product-parity v1 scope"
  source: audit follow-up 2026-12-08
  affects: [ops-compose-home]
