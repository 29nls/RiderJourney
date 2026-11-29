# TEST PLAN — RiderJourney

Rencana pengujian yang proporsional terhadap risiko. Mengacu pada PRD 14 dan 11.1. Tidak ada test yang sudah dijalankan pada Fase 0 karena belum ada kode; dokumen ini menetapkan apa yang harus ada dan bagaimana hasilnya dibuktikan.

## 1. Prinsip

- Setiap fitur diuji pada lapisan tempat logikanya berada: aturan bisnis di unit test, kontrak HTTP di integration test, alur pengguna di UI test.
- Tidak ada klaim "sudah diuji" tanpa perintah dan keluaran yang terlihat.
- Test yang gagal karena bug diperbaiki, bukan dihapus atau dilemahkan.
- Data uji tidak boleh memakai data produksi; seed hanya untuk development/test.
- Keamanan diuji dengan dua akun nyata di lingkungan uji, bukan dengan menyembunyikan tombol.

## 2. Piramida dan alat

| Lapisan | Cakupan | Alat yang direncanakan | Lingkungan |
|---|---|---|---|
| Unit backend | Use case, validator, entitlement, perhitungan trip, confidence bahaya, otorisasi murni | Jest, ts-jest | CI, tanpa I/O |
| Integration backend | Repository, transaksi, constraint, migrasi, route HTTP, WebSocket | Jest + Supertest + Testcontainers (PostgreSQL/PostGIS, Redis) | CI |
| Contract | Skema request/response terhadap `openapi.yaml`; event WebSocket | Validator skema + fixture | CI |
| Unit Android | ViewModel, use case, mapper, filter GPS, state machine | JUnit, MockK, Turbine, kotlinx-coroutines-test | CI |
| Repository Android | Mapping error, retry, cache, pagination | MockWebServer, Room in-memory | CI |
| UI Android | Alur kritis: onboarding, mulai tracking, join konvoi, kirim laporan | Compose UI Test, Robolectric bila sesuai | Emulator/perangkat |
| Security | IDOR, role escalation, invite abuse, data exposure | Test dua akun + skrip khusus | Staging |
| Load | 30 anggota/konvoi, banyak konvoi, WebSocket fan-out | k6 atau alat setara | Staging terisolasi |
| Manual lapangan | GPS, baterai, OEM, jaringan | Matriks perangkat PRD 14.2 | Perangkat nyata |

## 3. Matriks requirement ke pengujian

| Requirement | Unit | Integration | UI | Security | Catatan |
|---|---|---|---|---|---|
| ACC-01…ACC-03 | ✓ | ✓ | ✓ | ✓ | Duplikat username, format, sesi |
| ACC-04 hapus akun | ✓ | ✓ | ✓ | ✓ | Status permintaan, data turunan |
| ACC-05 consent | ✓ | ✓ | ✓ | — | Versi dan waktu tersimpan |
| RID-01/02, VEH-01…03 | ✓ | ✓ | ✓ | ✓ | Plat tidak bocor |
| MAP-02…05 | ✓ | ✓ | ✓ | — | Provider gagal, waypoint 1–7 |
| TRP-01…05 | ✓ | ✓ | ✓ | — | Layar mati, GPS hilang, pemulihan |
| CNV-01…06 | ✓ | ✓ | ✓ | ✓ | Kapasitas, invite, posisi |
| COM-01 | ✓ | ✓ | ✓ | ✓ | Retry tidak menggandakan |
| SAF-01…03 | ✓ | ✓ | ✓ | ✓ | TTL, duplikat, konfirmasi |
| Notifikasi | ✓ | ✓ | — | — | Idempoten |
| Admin minimum | ✓ | ✓ | — | ✓ | Audit |
| PRD 14.1 seluruh daftar | — | — | — | — | Menjadi acuan skenario manual |

## 4. Unit test yang wajib ada

### 4.1 Aturan bisnis

| ID | Kasus |
|---|---|
| BR-01 | Start trip kedua saat sesi aktif → 409; setelah finish → boleh |
| BR-02 | Join konvoi kedua saat masih aktif → 409; setelah keluar → boleh |
| BR-03 | Anggota biasa mengubah rute → 403; leader/co-leader → 200 dan `version` naik |
| BR-04 | Invite kedaluwarsa, melebihi `max_uses`, sudah di-revoke → ditolak |
| BR-05 | Location event tanpa consent atau konvoi tidak aktif → ditolak |
| BR-06 | `last_seen_at` lebih tua dari ambang → `stale: true` |
| BR-07 | Leader disconnect dengan co-leader → handoff; tanpa co-leader → status menunggu |
| BR-08 | Lompatan GPS ekstrem → flag kualitas, bukan ban |
| BR-09 | Hazard lewat `expires_at` → tidak muncul di nearby; confidence turun |
| BR-10 | Kapasitas dari entitlement, bukan dari body klien |
| BR-11 | Hapus akun → data turunan diproses, token dicabut |
| BR-12 | Pengguna diblokir tidak dapat mengirim pesan/mention |
| BR-13 | Retry upload/pesan tidak menggandakan |
| BR-14 | Offline → state degraded, bukan sukses palsu |
| BR-15 | Sesi tidak ditutup → draft `recovered`, bukan hilang |

### 4.2 Perhitungan

- Jarak trip: haversine/PostGIS, tolak titik akurasi rendah dan lompatan; hasil sama untuk data yang sama.
- Durasi: waktu berjalan tanpa jeda `paused`.
- Kecepatan rata-rata: jarak/durasi bergerak, bukan rata-rata kecepatan titik.
- Confidence bahaya: fungsi konfirmasi + usia laporan; monoton dan terbatas 0–1.
- Stale: batas tepat pada ambang (uji batas).
- Entitlement: paket, override, grace period, refund.

## 5. Integration test backend

- Migrasi dari database kosong berhasil dan dapat diulang (`migrate up`, `migrate down` bila didukung).
- Constraint ditegakkan: unique trip aktif, unique konvoi aktif, unique `client_message_id`, unique `provider_txn_id`.
- Transaksi: kegagalan di tengah start konvoi tidak meninggalkan anggota yatim.
- Otorisasi endpoint: tabel kasus untuk setiap resource (pemilik, anggota, non-anggota, moderator).
- WebSocket: handshake tiket, langganan room, penolakan tiket kedaluwarsa, broadcast posisi, pencabutan saat keluar.
- Idempotency: dua request dengan key sama menghasilkan satu baris dan respons sama.
- Pagination: cursor stabil saat ada data baru; tidak ada duplikat/hilang.
- Error mapping: provider timeout → 503 dengan kode, bukan 500.

## 6. UI test Android (alur kritis)

1. Onboarding → daftar/login → consent → profil minimum.
2. Buka peta → cari tempat → pilih tujuan → preview rute → mulai trip.
3. Tracking berjalan → jeda → lanjut → selesai → riwayat terbuka.
4. Buat konvoi → anggota join → posisi tampil → keluar → posisi hilang.
5. Kirim pesan saat offline → indikator pending → reconnect → terkirim sekali.
6. Buat laporan bahaya → tampil di peta → kedaluwarsa.
7. Izin ditolak: peta, tracking, mikrofon (Fase 2).

Setiap alur memeriksa state loading, empty, error, permission denied, dan offline.

## 7. Pengujian GPS dan kondisi lapangan

| Skenario | Data | Ekspektasi |
|---|---|---|
| Akurasi rendah | accuracy > ambang | Ditandai `low_accuracy`, tidak menambah jarak agresif |
| Lonjakan | Titik melompat 5 km dalam 2 detik | Ditolak/flag, tidak menambah jarak |
| GPS hilang | Tidak ada titik 2 menit | `gap` tersimpan, jarak tidak diinterpolasi |
| Terowongan | Akurasi memburuk lalu pulih | Marker stale, pemulihan tanpa duplikasi |
| Layar mati | Sesi aktif, layar dimatikan 30 menit | Tracking berlanjut sesuai izin, notifikasi tampil |
| Aplikasi dibunuh OS | Force stop saat sesi | Sesi dapat dipulihkan sebagai draft |
| Jaringan putus | Offline 10 menit | Titik tersimpan lokal, terkirim setelah pulih, tanpa duplikat |
| Berpindah Wi-Fi/seluler | Reconnect | WebSocket pulih, tidak ada pesan ganda |
| Hemat baterai | Mode aktif | Sampling menurun, indikator akurasi muncul |
| Simulasi 30 anggota | 30 klien satu konvoi | p95 update sesuai target PRD 1.4 pada lingkungan uji |

Alat: lokasi simulasi (GPX/fake provider), kontrol jaringan, dan perangkat fisik untuk validasi akhir.

## 8. Security test

| Kasus | Ekspektasi |
|---|---|
| Akun A membaca trip/kendaraan/pesan akun B | 404/403, tidak ada data |
| Anggota biasa mengubah role atau mengeluarkan leader | 403 |
| Non-anggota membuka WebSocket konvoi | 401/403 |
| Anggota keluar lalu memakai tiket lama | Ditolak |
| Brute force kode undangan | 429 setelah batas, audit |
| Upload file dengan MIME palsu | 415 |
| Signed URL kedaluwarsa | 403 |
| Moderator mencari pesan tanpa laporan | 403 |
| Replay `purchaseToken` | Tidak menambah entitlement |
| Log dan crash report | Tidak memuat token/koordinat/plat |
| Endpoint admin tanpa role | 403, audit percobaan |

## 9. Load test

Target mengikuti PRD 11.1 dan 1.4, diukur bukan diasumsikan:

- 30 anggota aktif dalam satu konvoi mengirim posisi setiap 5 detik.
- Beberapa konvoi serentak sesuai kapasitas staging yang disepakati.
- 100 pesan/menit per konvoi.
- Reconnect 10% klien secara bersamaan.
- Kriteria: tidak ada kehilangan event tanpa terdeteksi, p95 latensi sesuai target PRD, error rate dapat diterima, memori Redis stabil.

Hasil load test harus disertai tanggal, commit, ukuran instance, dan skrip yang dipakai. Belum ada yang dijalankan.

## 10. Gerbang CI

| Tahap | Perintah (direncanakan) | Gagal bila |
|---|---|---|
| Backend lint | `npm run lint` | Error lint |
| Backend typecheck | `npm run typecheck` | Error tipe |
| Backend unit | `npm test` | Test gagal |
| Backend integration | `npm run test:integration` | Container gagal atau test gagal |
| Kontrak | validasi OpenAPI yang dihasilkan dari DTO (dibuat pada awal Fase 1) | Skema tidak valid atau berbeda dari `API_CONTRACT.md` |
| Android lint | `./gradlew lintDebug` | Error lint |
| Android unit | `./gradlew testDebugUnitTest` | Test gagal |
| Android build | `./gradlew assembleDebug` | Build gagal |
| Admin | `npm run lint && npm run build` | Gagal |

Prasyarat mesin saat ini belum terpenuhi: JDK 8 bukan JDK 17/21, Android SDK tidak terdeteksi, Docker tidak tersedia. Lihat `PHASE_REPORTS/PHASE_0_REPORT.md`.

## 11. Bukti dan pelaporan

Setiap laporan fase mencantumkan:

- perintah yang dijalankan,
- kode keluar,
- ringkasan keluaran (jumlah test lulus/gagal),
- commit/working tree saat dijalankan,
- hal yang tidak dapat dijalankan beserta alasannya.

Screenshot atau rekaman hanya bukti tambahan, bukan pengganti test otomatis.

## 12. Bukti Fase 4 (dijalankan 2026-11-25)

Perintah: `cd backend && npm test` (build TypeScript + seluruh `dist/test`).

| Berkas | Cakupan | Hasil |
|---|---|---|
| `api.test.ts` | baseline auth, kendaraan, rute, trip, GPS noise | lulus |
| `phase2.test.ts` | convoy realtime dan kapasitas | lulus |
| `phase4.test.ts` | enam migrasi berurutan + tabel baru | lulus |
| `phase4.social.test.ts` | audience private/public/followers/community, cross-user, feed & komentar pagination, idempotensi reaksi, save/mention/hashtag/report/block/mute, album quota/permission/moderation | lulus |
| `phase4.replay.test.ts` | validasi ukuran/tipe/isi upload, signed URL akses + kedaluwarsa, replay gap/spike/low-accuracy + marker foto, poster SVG + export, poin/badge/leaderboard, preferensi notifikasi + rotate perangkat, hapus data sosial | lulus |

Hasil: **23 test lulus, 0 gagal**. `node tools/junk-check.mjs` melaporkan 0 baris mencurigakan pada 168 berkas. OpenAPI diregenerasi: 100 path.

Belum dijalankan pada fase ini: build Android, uji FCM dengan kredensial nyata, uji bucket S3 nyata, dan uji beban sosial.

## 13. Bukti Fase 5 (dijalankan 24 November 2026)

Perintah: `cd backend && npm test` (build TypeScript + seluruh `dist/test`).

| Berkas | Cakupan | Hasil |
|---|---|---|
| `api.test.ts` | baseline auth, kendaraan, rute, trip, GPS noise | lulus |
| `phase2.test.ts` | convoy realtime dan kapasitas | lulus |
| `phase4.test.ts` | tujuh migrasi berurutan + tabel baru | lulus |
| `phase4.social.test.ts` | audience, feed, komentar, album, moderasi | lulus |
| `phase4.replay.test.ts` | upload, signed URL, replay, poster, poin, notifikasi, deletion | lulus |
| `phase5.test.ts` | verifikasi billing palsu, replay token, notifikasi idempoten, batas kendaraan, RBAC/MFA/step-up, redeem idempoten, audit, export/deletion, kill switch | lulus |

Hasil: **29 test lulus, 0 gagal, exit 0**. `node tools/junk-check.mjs` melaporkan 0 baris mencurigakan pada 200 berkas. OpenAPI diregenerasi: **134 path**. `cd admin && npm run build` sukses dengan Next.js 16.4.6.

Tidak dijalankan pada fase ini:

- verifikasi Google Play nyata, RTDN Pub/Sub, dan service account;
- PostgreSQL/Redis/storage produksi dan uji backup/restore;
- load test staging (`backend/tools/load-test.mjs` tersedia, belum dieksekusi);
- klik-through browser admin, uji dua peran end-to-end, dan audit aksesibilitas;
- build Android, signing, crash monitoring, dan staged rollout.

## 14. Bukti API komunitas (dijalankan 24 November 2026)

Perintah: `cd backend && npm test` (build TypeScript + seluruh `dist/test`).

| Berkas | Cakupan | Hasil |
|---|---|---|
| `community.test.ts` | create komunitas + seed permission, join privat menjadi request, approve/decline, daftar anggota, perubahan role dengan permission, audit, post audience komunitas, album komunitas + media, join publik langsung | lulus |

Hasil: **36 test lulus, 0 gagal, exit 0**. `node tools/junk-check.mjs` melaporkan 0 baris mencurigakan pada 205 berkas. OpenAPI diregenerasi: **151 path**.

## 15. Bukti Phase 6 (26 November 2026)

Perintah dan hasil yang benar-benar dijalankan:

| Perintah | Lingkup | Hasil |
|---|---|---|
| `cd backend && npm run typecheck` | Dua tsconfig | exit 0 |
| `cd backend && npm test` | 40 test (37 lama + 3 baru) | 40 lulus, 0 gagal |
| `cd android && ./gradlew testDebugUnitTest` | 16 unit test | 16 lulus, 0 gagal |
| `cd android && ./gradlew assembleDebug` | APK debug | sukses |
| `cd admin && npm run build` | Next.js | sukses |
| `npm audit --omit=dev` (backend, admin) | Dependensi produksi | 0 kerentanan |
| GitHub Actions CI #3 pada `main` | backend + admin | sukses |
| GitHub Actions CI #4 pada `main` | backend, admin, android | sukses |

Test regresi baru di `backend/src/test/phase6.test.ts`:

- `login lockout counts failures per account, not per address` — 9 kegagalan → 401, ke-10 → 429 `LOGIN_LOCKED`, kata sandi benar tetap ditolak selama kunci aktif, dan login sukses menghapus penghitung.
- `password reset token is single-use even when two confirmations race` — dua konfirmasi paralel menghasilkan tepat satu 204 dan satu 401; pemakaian ulang ditolak; sesi lama dicabut.
- `malformed or unknown route ids answer 400/404 instead of a database error` — `INVALID_ID` untuk id non-UUID, 404 untuk UUID yang tidak ada.

Test Android baru: `ChatMergeTest` (2 kasus) memastikan penggabungan halaman tidak menggandakan pesan dan hasilnya terurut.

Yang **tidak** dijalankan: instrumented test, emulator, perangkat fisik, uji media terhadap S3/MinIO, uji Redis/LiveKit nyata, load test staging, dan uji Play Billing.

## 16. Bukti Phase 6.1 — media storage (26 November 2026)

Unit dan regresi (`cd backend && npm test`):

- **51 test**: 40 lulus, 0 gagal, 11 di-skip (berkas integrasi storage, butuh server nyata).
- Migrasi `0010_phase6_1.sql` ikut terverifikasi pada setiap bootstrap PGlite.

Integrasi storage (`npm run test:media` dengan server S3-compatible nyata):

| Kasus | Hasil |
|---|---|
| Presigned SigV4 + `HEAD` membuat media `ready` | lulus |
| Signature diubah, `content-type` salah, key pengguna lain | lulus (`403`) |
| Intent kedaluwarsa | lulus (`410 MEDIA_UPLOAD_EXPIRED`) |
| Objek tidak ada | lulus (`409 MEDIA_OBJECT_MISSING`) |
| Panjang objek salah | lulus (`409 MEDIA_SIZE_MISMATCH`) |
| Tipe/isi salah (magic bytes) | lulus (`409 MEDIA_CONTENT_MISMATCH`) |
| Checksum SHA-256 salah | lulus (`409 MEDIA_CHECKSUM_MISMATCH`) |
| Akses lintas pengguna | lulus (`404`) |
| Penyelesaian ganda | lulus (`duplicate: true`, satu baris `ready`) |
| Unggahan ulang ke key yang sama | lulus (`412`) |
| Hapus objek via outbox, enqueue ganda | lulus (satu baris, objek hilang) |
| Objek sudah hilang | lulus (`done`) |
| Kegagalan storage transien | lulus (retry, lalu `done`) |
| Penghapusan akun | lulus (outbox → worker → objek hilang) |

Perintah lokal yang dipakai:

```bash
MEDIA_S3_INTEGRATION=1 MEDIA_S3_ENDPOINT=http://127.0.0.1:8333 \
MEDIA_S3_BUCKET=rj-media-it MEDIA_S3_ACCESS_KEY=... MEDIA_S3_SECRET_KEY=... \
npm run test:media
```

Server yang dipakai: SeaweedFS 4.55 (`weed server -s3`). MinIO tidak tersedia karena proyek open-source-nya diarsipkan dan unduhannya dihentikan.

## 17. Bukti Phase 6.2 — storage lifecycle & Android media (27 November 2026)

Dijalankan di Windows, Node 22, JDK 21 (`android/.tooling/jdk-21.0.13.1+2`),
Gradle 8.13, AGP 8.11.1.

### 17.1 Backend (`backend/src/test/phase6_2.test.ts`)

```
npm run typecheck      → bersih
npm run build          → bersih
node --test dist/test/phase6_2.test.js
  tests 18, pass 18, fail 0
```

| Test | Perilaku yang dijaga |
| --- | --- |
| `expired intent with an orphan object…` | status `expired`, 1 job outbox, reservasi dilepas |
| `expired intent without an object…` | status `expired`, 0 job |
| `cleanup never touches ready media…` | objek `ready` tidak dihapus |
| `completion and expiration racing…` | satu pemenang; completion tidak pernah sukses |
| `completion after the deletion worker removed…` | `409 MEDIA_OBJECT_MISSING` |
| `the scheduled worker runs on its own…` | periode berjalan, `stopScheduled` berhenti |
| `two worker instances never delete the same job twice` | 6 job, 2 worker, tiap job `done` |
| `a job abandoned by a crashed worker…` | lease 10 menit diklaim ulang |
| `a job that always fails is dead-lettered…` | `status='failed'`, `last_error` terisi |
| `concurrent upload intents cannot exceed quota` | sebagian `409`, reservasi = jumlah yang lolos |
| `reconciliation rebuilds reservations…` | drift diperbaiki dari baris `pending` |
| `signed GET is scoped to the media…` | signature lintas media → `401` |
| `an expired signed URL is refused…` | `401 SIGNED_URL_EXPIRED` |
| `a viewer who may not see the media cannot mint…` | `404` untuk non-owner, `401` anonim |
| `a shared-purpose media id stays readable…` | avatar tetap terbaca pengguna lain |
| `completion trusts the stored object…` | `409 MEDIA_CHECKSUM_MISMATCH` |
| `a mismatched content type is rejected…` | `409 MEDIA_CONTENT_MISMATCH` |
| `the quota endpoint reports derived usage…` | `usedBytes` = jumlah `ready` |

Storage double (`FakeObjectStorage`) hanya dipakai sebagai unit double; suite
`media.integration.test.ts` tetap memakai SeaweedFS 4.55 lewat `S3ObjectStorage`.

### 17.2 Android

```
./gradlew --no-daemon lintDebug testDebugUnitTest assembleDebug
  BUILD SUCCESSFUL
  lint: 0 errors, 32 warnings
  testDebugUnitTest: 22 test, 0 gagal
    MediaChecksumTest 6, GpsFilterTest 8, TripStateMachineTest 6, ChatMergeTest 2
  app-debug.apk dihasilkan
```

`MediaChecksumTest` menutup SHA-256 (vektor `abc`, payload lebih besar dari
buffer, input kosong), `countBytes`, `needsNewIntent`, dan header presigned PUT
(hanya `Content-Type` dan `If-None-Match`, tanpa `Authorization`).

### 17.3 Yang belum dijalankan

- Storage integration SeaweedFS di mesin lokal (dijalankan di CI; tidak ada
  server S3 lokal di sini).
- Instrumented test / emulator: tidak tersedia.
- Pengujian AWS S3, IAM, STS, SSE: tidak ada kredensial.

## 18. Bukti Phase 6.3 — penghapusan, observability, scanning (27 November 2026)

Backend (`backend/src/test/phase6_3.test.ts`), 15 test:

| Test | Perilaku yang dijaga |
| --- | --- |
| `deleting own media enqueues the object…` | `deleting`, 1 job, kuota tetap sampai objek hilang |
| `deleting a media owned by someone else…` | `404`, status tidak berubah, anonim `401` |
| `deleting twice is idempotent…` | `duplicate: true`, satu job |
| `media referenced by a vehicle cannot be deleted` | `409 MEDIA_IN_USE` + detach melepas |
| `replacing an avatar detaches the old media…` | media lama `deleting`, mirror `rider_profiles` benar |
| `a replaced avatar that is still used elsewhere…` | media bersama tetap `ready` |
| `unscanned and quarantined media are refused…` | non-owner `404`; owner `200` |
| `the admin worker endpoint is closed…` | 401/403 untuk non-admin |
| `with no scanner the worker leaves media unscanned…` | tidak ada `clean` tanpa scanner |
| `the ClamAV adapter speaks INSTREAM…` | protokol clamd → `clean` |
| `a FOUND reply quarantines the media` | → `quarantined` + signature |
| `an unreachable scanner is a failure…` | → `scan_failed` |
| `the scan worker records clean…` | baris menjadi `clean`, `scanned_at` terisi |
| `a scan that keeps failing stops at the attempt limit…` | `scan_failed`, error tersimpan |
| `quota accounting keeps the same rule…` | `usedBytes = ready + deleting`, reservasi ditolak |

Dua test lama (`api.test.ts`, `phase4.test.ts`) mengunci daftar migrasi; keduanya
diperbarui untuk menyertakan `0012_phase6_3.sql` — bukan dilonggarkan, hanya
disesuaikan dengan migrasi yang memang baru.

Android: `lintDebug testDebugUnitTest assembleDebug` (hasil di laporan fase).

Yang belum dijalankan: clamd nyata (tidak ada Docker), emulator/instrumented
test, dan job CI.

## 19. Bukti Phase 6.4 — reliability & verifikasi (27 November 2026)

**Backend**

```bash
cd backend
npm run build
node --test --test-concurrency=1 --test-timeout=120000 "dist/test/*.test.js"
```

Serial karena setiap file menyalakan PGlite sendiri dan menjalankan PBKDF2;
paralel membuat test migrasi melewati timeout di mesin 2 core. Hasil final:
**103 test, 86 pass, 0 fail, 17 skip**.

- `phase6_4.test.ts` (9 test): reconcile requeue vs `deleted`, kuota ditahan,
  pembatalan (sebelum klaim, setelah klaim, media asing, sudah terhapus),
  dead-letter list/retry/409, moderasi (queue, 403 support, alasan wajib, approve,
  reject, reopen, `scan_status` tidak berubah), media pribadi `not_required`,
  alert dedup + recovery + `notifier.available=false`.
- `clamav.integration.test.ts`: 10 test, **skip** tanpa `CLAMAV_INTEGRATION=1`.
  Empat di antaranya memerlukan daemon nyata (clean, EICAR, multi-chunk, worker
  karantina, retry, reclaim lease); sisanya memakai server TCP terkontrol untuk
  kasus daemon mati, timeout, size limit, dan balasan tak terduga.

**Admin**

```bash
cd admin && npm run build
```

**Android**

```bash
cd android && export JAVA_HOME="$PWD/.tooling/jdk-21.0.13.1+2"
./gradlew.bat --no-daemon lintDebug testDebugUnitTest assembleDebug assembleDebugAndroidTest
```

Audit 36 warning lint: kategori dan tindakan ada di `PHASE_6_4_REPORT.md` §11.

**Status setelah PHASE 6.5 (lokal)**

- ClamAV nyata (daemon 1.4.7 Windows): **PASS** — 10/10 `clamav.integration.test.ts`.
- SeaweedFS 4.55 (lokal): **PASS** — 11/11 `media.integration.test.ts`.
- Backend suite serial: **PASS** — 86 pass, 0 fail, 17 skip (103 total).
- Admin build: **PASS**.
- Android lint: **PASS** — 0 error, 28 warning; unit test 22/22; assemble debug + androidTest **PASS**.
- Junk check: **PASS** — 0 suspect / 244 file.
- Dependency audit backend/admin: **PASS** — 0 vulnerability.

**Masih BLOCKED**

- GitHub Actions: workflow ada, belum dieksekusi (tidak ada `gh` CLI / push belum dilakukan).
- Emulator/device (`connectedDebugAndroidTest`): tidak ada emulator/adb.
- PostgreSQL/PostGIS nyata: tidak terpasang; migrasi hanya terbukti di PGlite.
- AWS S3 produksi: tidak diuji.
- Notifikasi eksternal: tidak ada provider.
- Moderasi otomatis eksternal: tidak ada provider.

## 20. Bukti Phase 6.5.2 — emulator & E2E perangkat (28 November 2026)

Status: **PASS** untuk eksekusi, **PARTIAL** untuk cakupan. Bukti lengkap:
`PHASE_6_5_2_REPORT.md`.

Runner: GitHub-hosted `ubuntu-latest` (kernel `7.0.0-1020-azure`, 4 CPU,
`vmx/svm` terlihat). `/dev/kvm` ada (`crw-rw---- root:kvm`) tetapi tidak bisa
dibaca user `runner`, sehingga action menambahkan `-accel off`; emulator 37
menolak flag itu. Perbaikan: udev rule mode 0666, assert `test -r`/`test -w`,
dan `disable-linux-hw-accel: false`. Emulator 37.3.10.0 boot dalam 30.9 detik.

| API | Job | Boot | Test | Hasil |
| --- | --- | --- | --- | --- |
| 34 | `android-emulator (34)` | `sys.boot_completed=1`, sdk 34, x86_64 | 26 | 26 lulus, 0 gagal, 0 skip |
| 36 | `android-emulator (36)` | `sys.boot_completed=1`, sdk 36, x86_64 | 26 | 26 lulus, 0 gagal, 0 skip |

Lapisan test dipisah: `testDebugUnitTest` (JVM) tetap di job `android`;
`connectedDebugAndroidTest` hanya di job emulator.

Backend yang dipakai job emulator adalah stack nyata: PostGIS 16-3.4,
migrasi 0001–0013, SeaweedFS 4.55, API `NODE_ENV=test` di `0.0.0.0:3000`.
Emulator menjangkau API lewat `10.0.2.2:3000` dan storage lewat
`adb reverse tcp:8333`.

Gate: `android/tools/check-connected-results.mjs` membaca manifest
`android/tools/required-connected-tests.txt` (26 id), menolak report kosong,
test hilang, skip, gagal, error, dan manifest yang tidak cocok dengan method
nyata di `androidTest`. Summary JSON per API diunggah sebagai artefak.

Belum diuji (jangan dianggap lulus): matriks status scan untuk penonton lain,
gangguan jaringan, process death, WorkManager recovery, kuota habis.

## 21. Phase 6.5.3 — ClamAV di job emulator (29 November 2026)

Status: perbaikan ditulis, **not verified** di GitHub Actions. Bukti lengkap:
`PHASE_6_5_3_REPORT.md`.

Regresi run #28 (`https://github.com/29nls/RiderJourney/actions/runs/46214022184`,
head `3625c16`, job `141193865094`/`141193865041`): dua tes media gagal dengan
`IllegalStateException: no signed url …` (`E2eSupport.kt:172`) dan
`IllegalStateException: No signed URL` (`MediaRepository.kt:251`). Akar masalah:
job `android-emulator` tidak punya ClamAV, `createMediaScanner` memilih
`NoOpMediaScanner` (`provider none`), jadi `scan_status` tetap `unscanned`,
`bytesServeable` false, dan `signGet` membalas `url: null,
blockedReason: MEDIA_NOT_READY`.

Perubahan:

- `android-emulator` mendapat service `clamav` (`clamav/clamav:1.4.7-debian`,
  port 3310, health `clamdcheck.sh`) dan env backend
  `MEDIA_SCANNER=clamav`, `CLAMAV_HOST=127.0.0.1`, `CLAMAV_PORT=3310`.
- Probe readiness clamd via INSTREAM payload nol sampai balasan `stream: OK`
  (`zPING` tidak dipakai: dapat membalas `database` saat masih loading).
- Gate boot: log backend wajib memuat `provider clamav`, jika tidak langkah
  GHA gagal dengan `::error::`. Tidak ada fallback diam ke scanner no-op.
- `SignedUrlResponse` memetakan `scanStatus`, `moderationStatus`,
  `pendingReview`, `blockedReason`; `MediaRepository.awaitServeable` menunggu
  hanya selama `MEDIA_NOT_READY`, dan error akhir memuat status scan/moderasi.
- `MediaSecurityE2ETest#aSignedCapabilityIsBoundToItsMediaId` menunggu
  `post_photo` `clean` + `approved` sebelum menukar capability, karena
  `verifySignedAccess` re-cek `bytesServeable` sebagai non-owner.

Yang **belum** diverifikasi: hasil run CI pada branch ini (API 34 dan 36), scan
ClamAV nyata di runner, perilaku `quarantined`/`scan_failed` end-to-end,
`awaitServeable` terhadap latensi `freshclam`, dan build JVM lokal
(`testDebugUnitTest` dijalankan bersamaan; lihat hasil di laporan). Batas
`bytesServeable`/`verifySignedAccess` tidak dilonggarkan dan
`check-connected-results.mjs` tidak diubah.
