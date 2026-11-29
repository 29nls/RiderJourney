---
id: phase-6-5-3-media-e2e-ci-closure
title: "Phase 6.5.3: ClamAV in the android-emulator CI job and honest media readiness"
category: decision
status: active
tags: [ci, media, android, clamav, scanning]
created: "2026-11-29T13:08:18"
updated: "2026-11-30T02:08:37"
---

<!-- compiled_truth -->
Job `android-emulator` (API 34 & 36) di `.github/workflows/ci.yml` menjalankan
ClamAV nyata (`clamav/clamav:1.4.7-debian`, port 3310) bersama backend. Tanpa
scanner, `scan_status` tetap `unscanned`, `bytesServeable` false, dan `signGet`
membalas `url: null, blockedReason: MEDIA_NOT_READY`.

## Pagar yang tidak boleh dilonggarkan

- `MEDIA_SCANNER=clamav` + gate boot `provider clamav` di `/tmp/backend.log`.
- `MediaService.bytesServeable`: scan `clean` wajib; `pending_review` hanya untuk
  `isOwner: true`; redemption anonim selalu `isOwner: false` → `SIGNED_URL_REVOKED`.
- `signature(mediaId, expires)` = HMAC-SHA256 atas `<mediaId>.<expires>`, jadi id
  lain → `SIGNED_URL_INVALID`.
- `android/tools/required-connected-tests.txt` (26 mandatory) dan
  `check-connected-results.mjs` tidak diubah.

## Cara tes membuktikan binding media id

`MediaSecurityE2ETest#aSignedCapabilityIsBoundToItsMediaId`: `E2e.awaitOwnerUrl`
poll `signGet` sampai scan `clean`, lalu `E2e.redeemAnonymous` (OkHttp polos, tanpa
`Authorization`/`TokenAuthenticator`, yang akan mengulang 401) ke id lain →
`SIGNED_URL_INVALID`, dan ke id aslinya (masih `pending_review`) →
`SIGNED_URL_REVOKED`. Dua kode berbeda itu bukti id terikat. Jalur "reviewer mint"
lama dihapus karena redeem selalu anonim; tidak ada akun moderator/MFA untuk tes ini.

## Bukti

Run `46297966532` (head `792f1d5`, branch `fix/phase-6.5.3-media-e2e`, PR #2):
9 job success, termasuk `android-emulator (34)` & `(36)` dan gate 26 tes mandatory.
Kompilasi androidTest lokal BLOCKED: Gradle 8.13 menolak JDK 25.


## Timeline

- time: 2026-11-29T13:08:18
  kind: decision
  summary: "Created this page: Phase 6.5.3: ClamAV in the android-emulator CI job and honest media readiness"
  source: PHASE_6_5_3_REPORT.md
  affects: [phase-6-5-3-media-e2e-ci-closure]

- time: 2026-11-30T02:08:37
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: "run 46297966532 / PR #2"
  affects: [phase-6-5-3-media-e2e-ci-closure]

- time: 2026-11-30T02:08:37
  kind: evidence
  summary: "Run 46297966532 (head 792f1d5) hijau di semua job, termasuk android-emulator 34/36 dan gate 26 tes; tes binding memakai SIGNED_URL_INVALID vs SIGNED_URL_REVOKED."
  source: run 46297966532
  affects: [phase-6-5-3-media-e2e-ci-closure]
