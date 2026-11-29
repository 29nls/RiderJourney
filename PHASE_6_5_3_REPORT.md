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

- `E2eSupport.kt`: `E2e.awaitServeable(mediaId, purpose, seconds=90)` — dibungkus
  `block(seconds + 30)`, error berisi `purpose mediaId` + status terakhir.
- `ProfileMediaE2ETest#uploadedAvatarBecomes…`: `resolveDownloadUrl` →
  `awaitServeable`, komentar menjelaskan mengapa menunggu verdict.
- `MediaSecurityE2ETest#aSignedCapabilityIsBoundToItsMediaId`: `awaitServeable(first)`
  sebelum `signUrlParts(first)` — capability diambil setelah baris disetujui.
  Asersi replay ke media lain tetap sama.
- Daftar mandatory tidak berubah: 26 tes.

## 5. Apa yang diverifikasi di sini

| Cek | Hasil | Label |
|---|---|---|
| `./gradlew compileDebugKotlin compileDebugAndroidTestKotlin` | BUILD SUCCESSFUL, exit 0 | **compile-only** (kotlin fallback: in-process compiler, JVM JDK 21) — fungsional `not verified` |
| `./gradlew testDebugUnitTest` (JVM) | BUILD SUCCESSFUL, exit 0 | unit tested — tak menyentuh `awaitServeable`/tes device |
| Parse `ci.yml` via `js-yaml` | 11 step, service `postgres`+`clamav` | not verified |
| Tes instrumented (`connectedDebugAndroidTest`) | tidak dijalankan — tak ada emulator lokal (Windows/Git Bash) | **BLOCKED** |
| Job `android-emulator` API 34/36 hijau | baru bisa setelah push | **not verified** |
| ClamAV 1.4 benar-benar memindai file ke `clean` di runner | belum | **not verified** |
| Pagar `quarantined`/`scan_failed` tetap menutup bytes | tidak diubah kode; tak dijalankan ulang | not verified |
| 429 Maven saat build | tidak dikejar (tanpa retry/backoff) | not verified |

## 6. Risiko terbuka

1. Deteksi malware di CI bergantung pada clamd menerima INSTREAM untuk PNG kecil.
   Bila clamd `available()` false, worker tidak memproses dan tes kembali kena
   timeout 90 detik dengan pesan berisi `scan=unscanned` — kini diagnostik, bukan bisu.
2. Gate `provider clamav` hanya membaca baris boot; bila worker gagal pindah provider
   setelah retry, log dibaca beberapa kali (`MEDIA_SCAN_RETRY_SECONDS`).
3. `awaitServeable` default 90 detik bisa ketat di runner cold-start
   (`freshclam` lambat). Naikkan bila terlihat timeout, bukan hapus gate.

## 7. Non-goals (tidak dikerjakan)

Video composer, fitur sosial, redesign UI, payment/subscription, deploy AWS Hyperledger,
refactor tak relevan. Tidak ada perubahan `scan_status`/`moderation_status` langsung di DB,
tidak ada media dibuat publik, tidak ada tes di-skip/ignore.

## 8. Rollback

Revert satu commit branch ini: service `clamav`, env scanner, probe, gate, dan tiga
perubahan Android hilang bersamaan; tak ada migrasi/DB/skema yang tersisa.

## 9. Langkah setelah merge

1. Jalankan run CI pertama di `main`, konfirmasi job `android-emulator` hijau untuk
   API 34 & 36 dengan ClamAV.
2. Bila API 36 merah karena waktu scan, naikkan `MEDIA_SCAN_POLL_SECONDS`/
   timeout `awaitServeable` terlebih dahulu.
3. Tetapkan status di `PRODUCTION_READINESS.md` sesuai hasil run itu — jangan
   `completed` sebelum bukti CI ada.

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
