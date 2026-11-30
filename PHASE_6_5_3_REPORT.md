# Phase 6.5.3 — Media E2E CI Regression Closure

## 1. Tujuan

Tutup regresi 2 tes media E2E di job `android-emulator` (API 34 & 36) CI run #28
tanpa melemahkan malware scanning (ClamAV), ownership, signed capability, atau
moderation.

## 2. Bukti kegagalan (baseline)

- Run: `https://github.com/29nls/RiderJourney/actions/runs/46214022184` — `CI verified`
  (run #28, head `3625c16`).
- Job API 34 `141193865094`, API 36 `141193865041`: `api=34 boot=1 executed=26
  passed=24 failed=2 mandatory=26 missing=0`.
- Error: `IllegalStateException: no signed url ...` (`E2eSupport.kt:172`) dan
  `IllegalStateException: No signed URL` (`MediaRepository.kt:251`).
- Emulator sendiri sehat; kegagalan murni di jalur media.

## 3. Akar masalah (`CI verified`)

Job `android-emulator` tidak menyediakan ClamAV:

1. `createMediaScanner` (`backend/src/media/module.ts:22`) memilih `ClamAvMediaScanner`
   hanya bila `config.mediaScanner === 'clamav'` **dan** `clamavHost` terisi.
   Tanpa keduanya jatuh ke `NoOpMediaScanner` (`name='none'`, `available()` false).
2. Upload selesai dengan `scan_status = 'unscanned'`; tidak ada worker yang memindahkannya.
3. `MediaService.bytesServeable` (`media.service.ts:374`) mensyaratkan `scan_status === 'clean'`,
   jadi `signGet` membalas `{ url: null, blockedReason: 'MEDIA_NOT_READY' }`.
4. Repository lama memperlakukan `url == null` sebagai kegagalan keras
   (`IllegalStateException("No signed URL")`) — bukan status yang bisa ditunggu.

Jalur moderasi ikut terkonfirmasi: `moderation.service.ts` mengantre
`post_photo`/`post_video`/`album_*`/`poster`/`hazard_photo`/`community_*` ke
`pending_review`, sedangkan `avatar`/`vehicle_photo` → `not_required`. Redemption
anonim (`verifySignedAccess`) re-cek `bytesServeable` dengan `isOwner:false`, jadi
media `pending_review` akan ditolak `SIGNED_URL_REVOKED` pada tes replay.

Yang **tidak** diubah: `bytesServeable`, `verifySignedAccess`, `signGet`, moderasi,
`required-connected-tests.txt`, `check-connected-results.mjs`. Kebutuhan ClamAV di
CI justru dipertahankan dan diperketat dengan gate yang gagal keras.

## 4. Perubahan

### 4.1 `.github/workflows/ci.yml` — job `android-emulator`

- Service baru `clamav`: image `clamav/clamav:1.4.7-debian`, port `3310`,
  health check `clamdcheck.sh`, `start_period: 180s`, `retries: 20`.
- Env backend: `MEDIA_SCANNER=clamav`, `CLAMAV_HOST=127.0.0.1`, `CLAMAV_PORT=3310`,
  `CLAMAV_TIMEOUT_MS`, `MEDIA_SCAN_POLL_SECONDS`, `MEDIA_SCAN_RETRY_SECONDS`.
- Readiness: probe `zINSTREAM\0\0\0\0\0` (payload nol) ke clamd, tunggu `stream: OK`.
  `zPING` tidak dipakai karena ClamAV 1.4 bisa membalas `database` saat masih loading.
- Gate boot: backend harus menulis log `Scan worker every <n>s, batch <n>, provider clamav`
  (`scan-worker.ts:139`) di `/tmp/backend.log`; bila tidak, step `::error::` lalu `exit 1`.
  Ini mencegah degradasi diam-diam ke `NoOpMediaScanner`.
- Artefak diagnostik: `/tmp/media-health.json`, `/tmp/backend.log`, `/tmp/seaweed.log`,
  plus step `ClamAV diagnostics` (`docker logs ${{ job.services.clamav.id }}`).

Keadaan: `CI verified` untuk root cause; jalur baru (probe + gate) `not verified` di
GitHub Actions sampai branch ini di-push. YAML di-parse lokal dengan `js-yaml` —
11 step, service `postgres` + `clamav` (label: **not verified** di CI,
hanya parse lokal).

### 4.2 Android — status kontrak, bukan pesan kosong

- `MediaModels.kt`: `SignedUrlResponse` menambah `purpose`, `scanStatus`,
  `moderationStatus`, `pendingReview`, `blockedReason` (semua nullable/default;
  `url` nullable).
- `MediaRepository.kt`:
  - `resolveDownloadUrl` satu percobaan; pesan kegagalan menyebut
    `blockedReason`, `scanStatus`, `moderationStatus`.
  - `awaitServeable(mediaId, waitSeconds=90)` polling mint asli tiap 1 detik **hanya**
    saat `blockedReason == MEDIA_NOT_READY`. Status final (`quarantined`,
    `scan_failed`, `rejected`, `hidden`) tidak di-retry dan error-nya membawa status
    scan/moderasi; `ApiException` server (berisi `code`) diteruskan utuh.
Happy-path UI tetap satu mint; polling hanya hidup di jalur tes.

### 4.3 E2E

- `E2eSupport.kt`: `awaitOwnerUrl(mediaId, seconds=90)` poll `signGet` asli sampai
  pemilik menerima `url` (scan `clean` sudah cukup; moderasi boleh
  `pending_review`), error timeout memuat `scan=`, `moderation=`, `reason=`.
  `redeemAnonymous(mediaId, expires, signature)` menembak `/v1/media/:id/access`
  lewat klien OkHttp polos — tanpa `Authorization`, tanpa `TokenAuthenticator`,
  karena klien app mengulang 401 sampai `Too many follow-up requests` — dan
  menyimpan body ke `E2e.lastBody`.
- `ProfileMediaE2ETest#uploadedAvatarBecomes…`: tetap `awaitServeable`; avatar
  `not_required`, jadi jalur ini tidak perlu berubah.
- `MediaSecurityE2ETest#aSignedCapabilityIsBoundToItsMediaId`: satu akun, dua
  `avatar` (purpose bersama, tersaji begitu scan `clean`). Capability media
  pertama ditukar ke id kedua → `401 SIGNED_URL_INVALID` (`signature()` =
  `sha256(mediaId.expires)`), lalu ke id aslinya → `200`. Satu `post_photo`
  membuktikan kontrak review: `url: null`, `blockedReason: MEDIA_NOT_READY`,
  `pendingReview: true`.
- `adminPassword`/`registerReviewer`/`signInReviewer`/`signUrlParts(mediaId)`
  dihapus: jalur itu mengasumsikan redeem non-owner bisa 200, padahal redeem
  anonim selalu `isOwner:false`. Tidak ada akun admin/MFA yang ditambahkan.
- Daftar mandatory tidak berubah: 26 tes.

## 5. Apa yang diverifikasi di sini

| Cek | Hasil | Label |
|---|---|---|
| Job `android-emulator` API 34 | run `46297966532` (head `792f1d5`), seluruh step success | **CI verified** |
| Job `android-emulator` API 36 | idem | **CI verified** |
| Gate 26 tes mandatory (`check-connected-results.mjs`) | step "Gate on the mandatory test manifest" success di kedua API — tak ada tes hilang/skip/gagal | **CI verified** |
| `aSignedCapabilityIsBoundToItsMediaId` | versi baru (avatar `200` vs `401`, `post_photo` tanpa URL) belum dijalankan; run hijau di atas memakai versi sebelumnya | not verified |
| ClamAV 1.4 memindai upload ke `clean` di runner | `awaitOwnerUrl`/`awaitServeable` lulus; `unscanned` akan timeout dan memerahkan job | **CI verified** (implisit; bukan log per file) |
| EICAR lewat upload → scan → mint | `clamav.integration.test.ts` 11/11 lulus dengan clamd nyata di port 3310: baris jadi `quarantined`, mint `409 MEDIA_QUARANTINED`, redemption bertanda tangan sah `401 SIGNED_URL_REVOKED` tanpa `downloadUrl` | integration tested (lokal), CI belum |
| Job lain: `backend`, `admin`, `android`, `media-integration`, `clamav-integration`, `postgres-integration`, `emulator-capability` | success | **CI verified** |
| `connectedDebugAndroidTest` di mesin lokal (Windows) | tak dijalankan — Gradle 8.13 menolak JDK 25, hanya JDK 8/25 tersedia | **BLOCKED** lokal |
| Pagar `quarantined`/`scan_failed` tetap menutup bytes | kode tidak diubah, tidak ada tes E2E baru untuk status itu | not verified |
| 429 Maven saat build | tidak muncul di run ini; tak ada retry/backoff | not applicable |

## 6. Risiko terbuka

1. Deteksi malware di CI bergantung pada clamd menerima INSTREAM untuk PNG kecil.
   Bila clamd `available()` false, worker tidak memproses dan tes kena timeout 90
   detik dengan pesan berisi `scan=unscanned` — diagnostik, bukan bisu.
2. Gate `provider clamav` hanya membaca baris boot; bila worker gagal pindah provider
   setelah retry, log dibaca beberapa kali (`MEDIA_SCAN_RETRY_SECONDS`).
3. `awaitOwnerUrl`/`awaitServeable` 90 detik cukup untuk runner ini, tetapi
   cold-start `freshclam` yang lebih lambat akan memerahkan job. Naikkan timeout,
   jangan hapus gate.

## 7. Non-goals (tidak dikerjakan)

Video composer, fitur sosial, redesign UI, payment/subscription, deploy AWS Hyperledger,
refactor tak relevan. Tidak ada perubahan `scan_status`/`moderation_status` langsung di DB,
tidak ada media dibuat publik, tidak ada tes di-skip/ignore.

## 8. Rollback

Revert satu commit branch ini: service `clamav`, env scanner, probe, gate, dan tiga
perubahan Android hilang bersamaan; tak ada migrasi/DB/skema yang tersisa.

## 9. Status penutup

Run `46297966532` (head `792f1d5`, branch `fix/phase-6.5.3-media-e2e`, PR #2)
menghijaukan kesembilan job, termasuk `android-emulator (34)` dan `(36)` beserta
gate 26 tes mandatory. Regresi run #28 tertutup di CI.

Yang boleh dinaikkan ke `CI verified`: job emulator dengan ClamAV nyata, gate
boot `provider clamav`, capability terikat media id. Yang tetap terbuka: matriks
`quarantined`/`scan_failed` untuk penonton lain, process death, WorkManager
recovery, gangguan jaringan, kuota habis.

## 10. Keputusan Brain & sinkron docs

Brain page `phase-6-5-3-media-e2e-ci-closure` (kategori: decision, status: active) dibuat via
CLI `node bin/brain.mjs create-page`; isinya keputusan + pagar batas + cara CI
membaca readiness + status bukti. Laporan ini **tidak** disalin ke Brain.

Docs yang disinkronkan tanpa menaikkan status jadi completed:

| Berkas | Perubahan | Status |
| --- | --- | --- |
| `docs/TEST_PLAN.md` | seksi 21 (ClamAV di job emulator) | not verified |
| `docs/PRODUCTION_READINESS.md` | seksi 14, checklist | BELUM |
| `docs/REQUIREMENTS_MATRIX.md` | seksi 5.1 + baris CI scanner | BLOCKED |
| `docs/ROADMAP.md` | seksi 14 | belum terverifikasi |
| `README.md` | paragraf Phase 6.5.3 | not verified |
