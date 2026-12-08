# ROADMAP — RiderJourney

Urutan pengerjaan mengikuti PRD 15. Tidak ada tanggal, durasi, atau jumlah tim yang dicantumkan karena PRD tidak menetapkannya; estimasi dibuat setelah Fase 1 slice pertama terukur.

## 1. Status

| Fase | Status | Catatan |
|---|---|---|
| 0 — Discovery dan fondasi | Selesai dengan pengecualian | Provider peta (exit criteria) belum dipilih; brand dan legal terbuka |
| 1 — MVP touring inti (P0) | Selesai sebagian | Auth, profil, garasi, peta/rute, trip, konvoi, chat, dan bahaya ada di backend dan Android; lihat `REQUIREMENTS_MATRIX.md` bagian 7 |
| 2 — Komunikasi dan komunitas (P1) | Sebagian | Backend sosial/komunitas/voice tersedia; klien Android belum memakainya. Lihat `PHASE_2_REPORT.md` |
| 3 — Journey dan engagement (P1/P2) | Sebagian | Replay, poster, album, poin ada di backend. Lihat `PHASE_4_REPORT.md` |
| 4 — Monetisasi dan fitur premium (P2) | Sebagian, mati secara default | Billing, entitlement, redeem, admin RBAC ada; `BILLING_ENABLED=false`. Lihat `PHASE_5_REPORT.md` |
| 6 — Integration & P0 gap closure | Selesai dengan blocker | Chat dan bahaya Android ditambahkan; P0 auth diperbaiki; media dan perangkat tetap BLOCKED. Lihat `PHASE_6_REPORT.md` |

Tabel di atas sebelumnya menyatakan fase 1–4 "belum dimulai". Itu tidak lagi benar: kode fase 1–5 sudah ada di repository, dan status per requirement dicatat di `REQUIREMENTS_MATRIX.md` serta laporan masing-masing fase. Status "sebagian" berarti jalur backend ada dan diuji, bukan bahwa klien Android sudah memakainya.

## 2. Fase 0 — Discovery dan fondasi

**Deliverable:** audit repository, ringkasan sistem, arsitektur, model data, kontrak API, kontrak realtime, threat model, matriks izin, rencana test, keputusan, dan laporan fase.

**Exit criteria PRD 15:**

| Kriteria | Status |
|---|---|
| Desain arsitektur disetujui | PASS — dokumen tersedia, menunggu review pemilik produk |
| Backlog terpecah | PASS — slice Fase 1 di bagian 3 |
| Risiko privasi lokasi dianalisis | PASS — `SECURITY_AND_PRIVACY.md` bagian 7 |
| Peta provider dipilih | BLOCKED — O-02, butuh keputusan lisensi/biaya |

**Prasyarat yang belum siap:** JDK 17/21, Android SDK, Docker/PostgreSQL/Redis lokal, repository git. Rincian di `PHASE_REPORTS/PHASE_0_REPORT.md`.

## 3. Fase 1 — MVP touring inti (P0)

Fase 1 dipecah menjadi tujuh slice yang masing-masing harus dapat dijalankan dan diuji sebelum slice berikutnya. Urutan ini menjaga agar vertical slice pertama tidak menunggu provider peta.

### Slice 1A — Walking skeleton

- Struktur monorepo `android/`, `backend/`, `admin/`, `infra/`.
- Backend NestJS: health check, konfigurasi, koneksi PostgreSQL/Redis, migrasi `0001_core_identity`.
- Verifikasi token OIDC/Firebase dan `POST /v1/auth/session`, `GET /v1/me`.
- Android: aplikasi Compose kosong dengan tema, navigasi, Hilt, dan panggilan `GET /v1/me` setelah login.
- CI: lint, typecheck, unit test, build backend; lint dan build Android.
- Bukti: `GET /health/ready` 200, migrasi berhasil, test unit lulus, build Android lulus.

**Gerbang:** semua perintah CI lulus di mesin/CI yang memenuhi prasyarat.

### Slice 1B — Profil, consent, garasi

- ACC-01…ACC-05, RID-01/02, VEH-01/03.
- Consent versioned, privasi profil, plat terenkripsi, media avatar.
- UI: onboarding, edit profil, daftar kendaraan, state izin media.

**Gerbang:** test otorisasi dua akun, plat tidak bocor, consent tercatat.

### Slice 1C — Peta, tempat, rute

- MAP-01…MAP-05 dengan adapter routing/geocoding.
- Preview rute, waypoint maksimal 7, fallback dan pesan gagal transparan.
- **Ketergantungan:** O-02 (provider). Tanpa keputusan provider, slice ini hanya dapat memakai adapter fake untuk test, bukan rilis.

**Gerbang:** test provider gagal, validasi waypoint, atribusi peta tampil.

### Slice 1D — Trip tracking dan riwayat

- TRP-01…TRP-05, BR-01, BR-15.
- Foreground service, sampling adaptif, penyimpanan lokal, batch titik, pemulihan draft.
- UI: sesi aktif, jeda/lanjut, ringkasan, riwayat.

**Gerbang:** test GPS (akurasi rendah, lonjakan, gap, layar mati, app dibunuh), tidak ada duplikasi titik.

### Slice 1E — Konvoi, live location, chat

- CNV-01…CNV-06, COM-01, BR-02…BR-07.
- Invite code, kapasitas server-side, snapshot posisi, WebSocket, chat idempoten.
- UI: buat/join, lobby, peta anggota, chat, keluar.

**Gerbang:** test dua/ tiga klien, pencabutan akses, stale, beban 30 anggota (PRD 11.1).

### Slice 1F — Bahaya dan notifikasi

- SAF-01…SAF-03, PRD 5.13.
- TTL, konfirmasi, confidence, push undangan/status, preferensi kategori.
- UI: kontrol cepat laporan, detail, peringatan.

**Gerbang:** test TTL, duplikat, rate limit, push idempoten.

### Slice 1G — Admin minimum dan hardening

- Admin: user, suspend/reinstate, laporan bahaya, config, audit.
- Security test penuh, load test, observability, backup/restore, deklarasi Play.
- Acceptance gate PRD 14.3 diuji satu per satu.

**Gerbang:** seluruh acceptance gate MVP PASS atau blocker tercatat; beta terbatas dapat dimulai.

## 4. Fase 2 — Komunikasi dan komunitas (P1)

- LiveKit/PTT dan voice room, prioritas audio dengan navigasi (COM-03…COM-06).
- Komunitas/klub, role, agenda, channel, artikel, album (CMT-01…CMT-06).
- Feed, follow, komentar, reaksi, blokir, notifikasi sosial (SOC-01…SOC-06).
- Co-leader dan handoff (CNV-07), kendaraan tambahan dan kendaraan utama (VEH-02), tema peta, navigasi suara, tempat favorit lanjutan.
- Moderation tools untuk konten komunitas.

**Exit criteria PRD 15:** pengujian audio dan moderasi lulus; permission dan kebijakan lokasi jelas.

## 5. Fase 3 — Journey dan engagement (P1/P2)

- Replay perjalanan (TRP-06), poster original dan ekspor gambar (TRP-07).
- Pipeline media lengkap, album pribadi/komunitas.
- Profil bertema, badge, leaderboard dengan anti-fraud dan opt-out.
- Poin dan ledger yang sudah berjalan.

**Exit criteria PRD 15:** media pipeline stabil, biaya storage terukur, kontrol privasi tersedia.

## 6. Fase 4 — Monetisasi dan fitur premium (P2)

- Paket Free/Pro/Pro Plus, Google Play Billing, entitlement, restore, refund/grace (PRD 5.12).
- Ekspor video, peta premium, avatar 3D/asset store, redeem, website komunitas.
- Rekonsiliasi billing, audit fraud, optimasi biaya routing/audio/storage/CDN.

**Exit criteria PRD 15:** audit billing, fraud, hak aset, dan unit economics selesai.

Kapasitas 3/20/30 dan harga belum final (PRD 5.5, 17 butir 4); implementasi memakai konfigurasi.

## 7. Ketergantungan lintas fase

| Butir | Dibutuhkan pada | Status |
|---|---|---|
| Provider tile/routing/geocoding/cuaca | Slice 1C | Terbuka (O-02) |
| Brand, domain, package name | Sebelum Play Console | Terbuka (O-01) |
| Kebijakan retensi dan legal | Sebelum beta | Terbuka (O-04, O-07) |
| Akun Google Play Billing dan produk | Fase 4 | Belum dimulai |
| Firebase/OIDC, FCM, storage, LiveKit | Slice 1A/1E/2 | Belum disiapkan |
| Perangkat uji dan jaringan | Slice 1D/1G | Belum disiapkan |

## 8. Acceptance gate per fase

Gate ini melengkapi exit criteria PRD 15; sebuah fase tidak ditutup hanya karena fitur tampil di UI.

| Fase | Gate yang harus lulus | Bukti yang disimpan |
|---|---|---|
| 0 | Dokumen lengkap dan konsisten; seluruh requirement ber-ID terpetakan; tidak ada secret; pemeriksaan awal dijalankan | Laporan Fase 0, audit dokumen, hasil `npm test` kondisi awal |
| 1 | Acceptance gate MVP PRD 14.3 (10 butir); otorisasi dua akun; GPS/offline/FGS; WebSocket 30 anggota; build Android + backend + admin lulus | Test log, laporan slice, hasil load test, APK internal |
| 2 | Audio/PTT lulus uji jaringan buruk; moderasi komunitas; role dan channel teruji; tidak ada kebocoran lokasi | Test audio, security test, laporan moderasi |
| 3 | Pipeline media stabil; biaya storage terukur; replay/poster berjalan; kontrol privasi media | Laporan biaya, test media, sample poster |
| 4 | Audit billing/fraud; hak aset; unit economics; entitlement server-side teruji | Rekonsiliasi billing, audit aset, laporan biaya |

Status gate Fase 0: dokumen dan pemetaan PASS; persetujuan pemilik produk dan provider peta BLOCKED (lihat `PHASE_REPORTS/PHASE_0_REPORT.md`).

## 9. Definition of Done per slice

Slice hanya ditutup bila:

- UI terhubung ke use case dan sumber data nyata (bukan data hardcoded).
- Endpoint, migrasi, dan otorisasi tersedia bila dibutuhkan.
- Loading, empty, error, retry, permission denied, offline, dan stale ditangani.
- Test relevan dibuat dan dijalankan; hasilnya dilampirkan.
- Tidak ada secret di repository.
- Dokumentasi kontrak diperbarui bila berubah.
- Risiko dan known issue dicatat di laporan fase.

## 10. Yang tidak dijadwalkan

Fitur di luar PRD 2.1, integrasi darurat resmi tanpa perjanjian, navigasi offline penuh, musik komersial tanpa lisensi, video call, dan integrasi ECU/OBD tidak masuk roadmap ini (PRD 2.2).

## 11. Phase 6.2 — storage lifecycle & Android media (selesai 27 November 2026)

Status: **selesai untuk lingkup 6.2**; belum menjadi gate production.

Yang tertutup:

- Pembersihan upload kedaluwarsa (HEAD → CAS → outbox → lepas reservasi).
- Worker penghapusan terjadwal, aman multi-instance, dead-letter termonitor.
- Kuota penyimpanan per pengguna dengan reservasi atomik dan rekonsiliasi.
- Audit otorisasi unduh dan capability URL.
- Integrasi Android: upload, checksum streaming, retry, avatar, foto kendaraan.

Yang menjadi pekerjaan fase berikutnya (belum dikerjakan):

- Provider scanning/moderation nyata dan alur karantina.
- IAM/STS least privilege, bucket policy, SSE, dan pengujian terhadap AWS nyata.
- Endpoint penghapusan media sehingga aset tak terpakai berhenti memakan kuota.

## 12. Phase 6.3 — penghapusan, observability, scanning (selesai 27 November 2026)

Yang tertutup:

- `DELETE /v1/media/:id` dengan pemeriksaan referensi dan outbox transaksional.
- Kuota yang menghitung media `deleting` sampai objek benar-benar hilang.
- Penggantian avatar/foto kendaraan yang melepas referensi secara atomik.
- Admin health endpoint untuk worker penghapusan, pembersihan upload, dan scan.
- Adapter ClamAV nyata + scan worker dengan retry, karantina, dan fail-closed.

Yang masih terbuka (bukan bagian fase ini):

- Uji terhadap clamd sungguhan (butuh container) dan provider moderasi konten.
- Instrumented test Android di emulator/perangkat.
- IAM/STS, bucket policy, SSE, dan verifikasi AWS nyata.
- Video upload di Android (belum masuk scope).

## 13. Phase 6.4 — reliability & verification closure (selesai 27 November 2026)

Lingkup: pemulihan penghapusan, pembatalan aman, dead-letter recovery, integrasi
ClamAV nyata (lokal BLOCKED, CI disiapkan), moderasi konten manual sebagai sumbu
terpisah, alerting operasional provider-agnostic, audit lint Android, dan
dokumentasi operasional.

Yang ditutup dari 6.3: status `deleting` tanpa batas waktu, tidak ada cara
pembatalan, tidak ada jalur retry dead letter, moderasi belum ada, alert belum
ada, dan tiga warning lint yang bersifat correctness/security.

Yang tetap terbuka dan menjadi kandidat fase berikutnya: penyedia moderasi
eksternal (butuh kredensial), pengiriman notifikasi (butuh provider), layar
composer video di Android, uji perangkat nyata, dan validasi AWS/IAM.

## Status verifikasi (PHASE 6.5)

SeaweedFS 4.55 dan ClamAV 1.4.7 diuji nyata secara lokal (PASS). GitHub Actions,
emulator, PostgreSQL/PostGIS nyata, AWS S3 tetap BLOCKED. Lihat `PHASE_6_5_REPORT.md`.

## 13. Phase 6.5.2 — emulator infrastructure & E2E perangkat (selesai 28 November 2026)

Hasil: blocker emulator tertutup dan suite perangkat berjalan nyata.

- Akar masalah: `/dev/kvm` ada tetapi tidak bisa dibuka user runner, sehingga
  action menambahkan `-accel off` yang ditolak emulator 37. Perbaikan: udev 0666
  + assert read/write + `disable-linux-hw-accel: false`. Tanpa TCG.
- Emulator API 34 dan 36 boot di `ubuntu-latest`; 26 instrumented test lulus di
  kedua API (run `46097769865`, commit `eb8ee59`).
- Gate hasil test berbasis manifest 26 id, dengan summary JSON per API.
- Suite berjalan terhadap backend nyata: PostGIS, migrasi, SeaweedFS, API.

Langkah berikutnya (bukan bagian fase ini): ClamAV di job emulator untuk matriks
status scan, process death + WorkManager recovery, gangguan jaringan,
screenshot saat gagal, lalu provider notifikasi/moderasi dan staging AWS.
Rincian: `PHASE_6_5_2_REPORT.md`.

## 14. Phase 6.5.3 — ClamAV di job emulator (29 November 2026)

Hasil: regresi media E2E run #28 diperbaiki di akar dan **CI verified** pada run
`46297966532` (head `792f1d5`), API 34 dan 36 hijau.

- Job `android-emulator` tidak menjalankan ClamAV, sehingga backend memakai
  `NoOpMediaScanner` dan setiap upload tetap `unscanned`. `signGet` lalu
  membalas `url: null, blockedReason: MEDIA_NOT_READY`, yang diterjemahkan
  repository menjadi `IllegalStateException` — itu dua kegagalan run #28.
- Perbaikan: service ClamAV 1.4.7 di job emulator, probe readiness INSTREAM,
  gate boot `provider clamav` yang gagal keras, dan poll E2E terhadap endpoint
  mint nyata (`awaitServeable`). Batas akses bytes tidak dilonggarkan.
- Sisa: matriks `quarantined`/`scan_failed` untuk penonton lain, process death,
  WorkManager recovery, gangguan jaringan. Rincian: `PHASE_6_5_3_REPORT.md`.

## 15. Penyelarasan pasca-audit (D-041…D-045)

Keputusan dari audit Phase 6.5.x:

- **Auth** — `AUTH_MODE=local` hanya dev/CI; `NODE_ENV` tanpa default; guard boot menolak di luar `development`/`test` dan diuji (D-041/D-047). Verifier OIDC generik (issuer/JWKS/audience) sudah dibangun dan diuji dengan JWKS stub lokal (D-046); sisa: jalur provisioning akun OIDC (`auth_uid`).
- **Provider peta** — O-02 ditutup ke MapLibre + Stadia Maps (D-042). HTTP 429 kini dipetakan ke `PROVIDER_RATE_LIMITED` + Retry-After; cache/fallback dan uji kualitas rute nyata masih tersisa.
- **Android** — satu modul; §7.1 jadi target state (D-043).
- **Modul tanpa klien** — social/communities/posts/rewards/billing backend-only, default-off; kelima modul tidak di-mount saat off (404) dengan tes (D-044). Klien: posts/social → communities → rewards → billing.
- **Ops** — tidak ada `infra/`; compose dev di `ops/docker-compose.dev.yml` (D-045); job CI `compose-smoke` menjalankan `up -d --wait` (D-048). Docker tidak tersedia di workspace build ini.
- **Artefak deploy** — `backend/Dockerfile` (node:24-slim, non-root, NODE_ENV=production); boot AUTH_MODE=oidc diverifikasi lokal (D-049).
- **Kontrak API** — `docs/openapi.json` di-regenerate (166 path) dengan cek drift di CI (D-049).
- **Parity v1** — scope = siklus hidup konvoi + peta live + voice intercom + riwayat trip; sisanya di balik flag (D-048). Spesifikasi perilaku + gap analysis: `docs/PRODUCT_PARITY.md`.

## 16. Konvoi realtime (backend, D-050)

Lingkup yang diperluas di backend konvoi (bukan rewrite):

- Peran baru `road_captain` dan `sweeper` (migration 0015; constraint diperluas).
- Left-behind server-side: jarak jaga + durasi, dapat dikonfigurasi (`CONVOY_BEHIND_DISTANCE_M`, `CONVOY_BEHIND_SECONDS`), event `convoy.member.behind`.
- Breadcrumb posisi PostGIS (`convoy_positions`) dengan retensi (`CONVOY_BREADCRUMB_RETENTION_DAYS`, job retensi); posisi live tetap Redis.
- Fan-out antar-instance lewat Redis pub/sub (`rj:convoy:bus`), bukan hanya room in-process.
- Tes authz/privacy baru: `backend/src/test/convoy-realtime.test.ts`.

Sudah ada sebelumnya (tidak diubah): create/join by code/leave/kick/end, kapasitas server, tiket sekali-pakai, rate limit posisi 1/detik, consent + toggle berbagi, presence/stale, replay `sinceSeq`.

## 17. Voice intercom (backend, D-051)

- LiveKit self-host default (Apache-2.0); Cloud opsional. Dev server di `ops/docker-compose.dev.yml`.
- `POST /v1/convoys/:id/voice/token`: TTL pendek, room `convoy-{id}` server-derived, anggota aktif saja, grant publish+subscribe saja, cap peserta, rate limit token per user, `FEATURE_VOICE` di-enforce via non-mount.
- Leave/kick/end memanggil LiveKit RoomService `RemoveParticipant`/`DeleteRoom` (best-effort, tidak memblokir perubahan keanggotaan).
- Secret hanya dari env; tidak masuk bootstrap config.
- Tes: `backend/src/test/voice.test.ts` (non-member 403, cap 409, klaim token, rate limit 429, leave/kick revoke, close room saat end). LiveKit admin di-fake di tes — klien Twirp tidak dieksekusi tanpa server.
- Belum: webhook LiveKit (bila dipakai, verifikasi tanda tangan), uji perangkat (Bluetooth/audio), UI Android.

## 18. Android tracking + peta konvoi (D-052)

- `TripTrackingService` (FGS type location): sampling adaptif (bergerak/diam) + aksi notifikasi jeda/lanjut/stop.
- Alur izin dua langkah: `domain/PermissionFlow` + `ui/LocationDisclosure`; foreground dulu, background terpisah, penolakan ditangani halus.
- Peta: posisi sendiri + anggota (nama, heading, stale, role leader/sweeper) + jarak ke leader (`domain/Geo`).
- Status koneksi: `domain/ConvoyConnectionTracker` (connecting/live/stale/offline).
- Tes unit: domain di atas. **Belum dijalankan** (tidak ada JDK/Android SDK di lingkungan ini).
- Belum: wiring disclosure ke entry point, transport lokasi konvoi di FGS (D-036), baterai OEM di perangkat nyata.

## 19. Android voice intercom (D-053)

- `VoiceForegroundService` (FGS type microphone), dimulai hanya dari aksi UI foreground; gagal-start OS ditangani (start() → false).
- State machine murni `domain/VoiceStateMachine` (mic hanya terbuka untuk PTT-press atau open-mic), `domain/VoiceTokenPolicy` (refresh sebelum kedaluwarsa).
- Notifikasi: aksi mute/leave. Audio focus + ducking; routing speaker/Bluetooth (BLUETOOTH_CONNECT); auto-leave saat kick/konvoi berakhir.
- Matriks uji manual: `docs/ANDROID_VOICE_TEST_MATRIX.md` — **semua NOT RUN** (tidak ada perangkat/JDK/SDK).
- Belum: wiring service ↔ Compose state, noise suppression konkret, uji perangkat.

## 20. Trip history + convoy push (D-054)

- Track disederhanakan RDP (epsilon 25 m) saat finish, disimpan di `trips.track_simplified`; titik mentah tetap di PostGIS.
- Waypoint trip: catatan + foto opsional via pipeline media/ClamAV (`trip_waypoints`, validasi kepemilikan media).
- Berbagi trip eksplisit: privat default; `PATCH /v1/trips/:id/sharing` + akses read untuk penerima saja.
- Push convoy: invite/started/ended/member-left-behind, opt-out `convoy`, tanpa lokasi di payload.
- Tes: `backend/src/test/rdp.test.ts`, `trips_push.test.ts`.
- Di luar scope (tetap off): sticker/share card, music player, screen recording, ads, SOS.
