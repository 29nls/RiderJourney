---
id: auth-mode-prod
title: "Auth: local only for dev/CI, OIDC for production"
category: decision
status: active
tags: [auth, oidc, security, firebase]
created: "2026-12-08T07:39:52"
updated: "2026-12-08T08:24:55"
---

<!-- compiled_truth -->
AUTH_MODE=local is dev/test only; production uses OIDC (D-006), initial IdP Firebase Auth.

Implemented:
- Generic OIDC verifier (backend/src/auth/oidc-verifier.ts): issuer, audience, JWKS from config, asymmetric algs only. Unit-tested with a local keypair + JWKS stub.
- Identity is keyed on the PAIR (auth_issuer, auth_uid), not auth_uid alone: a provider subject is only unique within one issuer, so a single-column key would break on an IdP swap. Migration 0014 has both columns and a partial unique index on the pair.
- First-login provisioning (backend/src/auth/oidc-provisioning.service.ts): race-safe upsert on the pair, and it never auto-links to an existing account by email unless the provider says email_verified. Different verified email -> Conflict.
- AuthGuard resolves per mode; in oidc mode a local-style (HS256) token is rejected. Tested in backend/src/test/oidc-provisioning.test.ts.
- NODE_ENV has no default; empty NODE_ENV and AUTH_MODE=local outside dev/test both throw (backend/src/test/config.test.ts).

Open gap: username/display_name derivation on provision is simple (email localpart + suffix); account linking rules may need product review.


## Timeline

- time: 2026-12-08T07:39:52
  kind: decision
  summary: "Created this page: Auth: local only for dev/CI, OIDC for production"
  source: created via brain create-page
  affects: [auth-mode-prod]

- time: 2026-12-08T07:40:24
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit 2026-12-08
  affects: [auth-mode-prod]

- time: 2026-12-08T07:57:06
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [auth-mode-prod]

- time: 2026-12-08T07:57:06
  kind: decision
  summary: "OIDC verifier built and unit-tested with a local JWKS stub; NODE_ENV no longer defaults; auth_uid migration added (D-046/D-047). Remaining: OIDC account provisioning"
  source: audit follow-up 2026-12-08
  affects: [auth-mode-prod]

- time: 2026-12-08T08:24:55
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [auth-mode-prod]

- time: 2026-12-08T08:24:55
  kind: reversal
  summary: "Mapping key corrected to (auth_issuer, auth_uid): sub is unique only within an issuer, so auth_uid alone would break on IdP swap. Provisioning + reject-local-token now implemented and tested (D-046)"
  source: audit follow-up 2026-12-08
  affects: [auth-mode-prod]
