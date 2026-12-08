# ARCHITECTURE — RiderJourney

Rancangan arsitektur untuk implementasi bertahap. Mengikuti PRD 9 dan batas fase PRD 15. Keputusan yang belum final dicatat di `DECISIONS.md`.

## 1. Prinsip yang mengikat

1. Backend adalah sumber kebenaran untuk hak akses, keanggotaan, kapasitas, paket, kuota, dan entitlement.
2. Semua mutasi melewati autentikasi, validasi, otorisasi, rate limit, dan idempotency bila relevan (PRD 9.4).
3. Provider peta, routing, geocoding, cuaca, storage, voice, push, dan billing berada di balik adapter (PRD 9.2, 9.4).
4. Posisi live adalah data sementara di Redis, bukan baris database transaksional (PRD 8 catatan, 9.4).
5. Modular monolith lebih dulu; tidak ada microservices, event bus eksternal, atau abstraksi tanpa use case (prompt 4 butir 11).
6. Tidak ada secret, service-role key, atau kredensial database di aplikasi mobile maupun repository.

## 2. Bentuk sistem

Tiga klien/proses dan satu backend:

| Komponen | Teknologi | Tanggung jawab |
|---|---|---|
| Aplikasi Android | Kotlin, Compose M3, Hilt, Room, WorkManager, MapLibre | UI, tracking lokal, cache, sinkronisasi |
| API backend | NestJS + TypeScript (modular monolith) | REST `/v1`, otorisasi, transaksi, WebSocket |
| Worker | Proses Node terpisah dari image yang sama | Push, media, moderasi, ekspor, rekonsiliasi billing |
| Admin web | Next.js + TypeScript | Operasional dan moderasi dengan RBAC |
| PostgreSQL + PostGIS | Data transaksional dan geospasial | Akun, trip, konvoi, konten, audit |
| Redis | Live position, presence, rate limit, pub/sub, idempotency | Data sementara ber-TTL |
| Object storage S3-compatible | Media dan poster | Signed URL berbatas waktu |
| LiveKit SFU | Voice/PTT Fase 2 | Media audio real-time |

## 3. Batas modul backend

Satu aplikasi NestJS, modul berbatas. Aturan dependensi:

- Modul boleh bergantung pada `core` (konfigurasi, database, redis, auth guard, audit, outbox).
- Modul domain tidak mengimpor repositori modul lain; komunikasi lewat service publik atau event internal.
- Tidak ada tipe entitas database yang bocor ke controller; semua input/output memakai DTO.

| Modul | Isi | Requirement |
|---|---|---|
| `identity` | Verifikasi token, pemetaan `sub` → user, sesi, consent | ACC-01…ACC-05 |
| `profiles` | Profil, privasi, pengaturan | RID-01, RID-02 |
| `vehicles` | Garasi, kendaraan utama, plat terenkripsi | VEH-01…VEH-03 |
| `places` | Pencarian, nearby, favorit | MAP-02, MAP-05 |
| `routing` | Preview rute, waypoint, fallback provider | MAP-03, MAP-04 |
| `trips` | Sesi, titik, agregasi, riwayat, pemulihan | TRP-01…TRP-05 |
| `convoys` | Siklus konvoi, anggota, undangan, kapasitas | CNV-01…CNV-08 |
| `realtime` | Gateway WebSocket, ticket, room, presence | PRD 10.2 |
| `chat` | Pesan konvoi, pagination, idempotensi | COM-01, COM-02 |
| `hazards` | Laporan, TTL, konfirmasi, confidence | SAF-01…SAF-04 |
| `communities` | Klub, role, agenda, channel, album | CMT-01…CMT-07 |
| `social` | Feed, komentar, reaksi, follow, blokir | SOC-01…SOC-06 |
| `media` | Unggah, validasi, signed URL, moderasi | PRD 5.10 |
| `billing` | Verifikasi Google Play, entitlement, rekonsiliasi | PRD 5.12 |
| `rewards` | Ledger poin, badge, leaderboard, redeem | RWD-01…RWD-05 |
| `notifications` | Push, preferensi, badge unread | PRD 5.13 |
| `moderation` | Laporan, tindakan, audit | PRD 5.14 |
| `admin` | Endpoint operasional dengan RBAC | PRD 5.14 |
| `config` | Remote config, minimum version, feature flag | PRD 9.4 |

## 4. Pipeline permintaan

Urutan tetap untuk setiap endpoint:

```text
TLS → requestId → authn (TokenVerifier) → validasi DTO → otorisasi resource
    → rate limit → idempotency (bila mutasi retryable) → handler dalam transaksi
    → outbox event → respons
```

- **Otorisasi** selalu memeriksa kepemilikan atau keanggotaan di server, bukan hanya role. Contoh: `PATCH /v1/vehicles/{id}` memeriksa `vehicles.owner_id = auth.user.id`.
- **Idempotency** menyimpan hash body + kunci di Redis 24 jam; hasil pertama diputar ulang untuk kunci yang sama. Untuk pesan, unique index `(convoy_id, sender_id, client_message_id)` menjadi lapisan kedua.
- **Transaksi** membungkus perubahan multi-tabel (mis. konvoi + anggota + audit). Efek eksternal (push, FCM) dipicu setelah commit lewat outbox.
- **Audit** menulis `admin_audit_logs` untuk tindakan admin dan perubahan entitlement (PRD 5.14, 11.4).

## 5. Adapter

```ts
export interface RoutingProvider {
  preview(input: RouteRequest): Promise<RouteResult>;
  health(): Promise<ProviderHealth>;
}

export interface GeocodingProvider {
  search(query: string, near?: LatLng, limit?: number): Promise<PlaceResult[]>;
  reverse(point: LatLng): Promise<PlaceResult | null>;
}

export interface WeatherProvider {
  at(point: LatLng): Promise<WeatherSnapshot>;
}

export interface ObjectStorage {
  createUploadUrl(input: UploadIntent): Promise<SignedUpload>;
  createReadUrl(key: string, ttlSeconds: number): Promise<string>;
  delete(key: string): Promise<void>;
}

export interface PushSender {
  send(tokens: string[], message: PushMessage): Promise<PushResult>;
}

export interface BillingVerifier {
  verifyPurchase(token: string, productId: string): Promise<PurchaseState>;
}

export interface TokenVerifier {
  verify(jwt: string): Promise<AuthenticatedSubject>;
}
```

Aturan adapter: setiap adapter punya implementasi `fake` untuk test dan implementasi produksi yang dipilih lewat konfigurasi. Kegagalan provider mengembalikan error terklasifikasi (`PROVIDER_TIMEOUT`, `PROVIDER_UNAVAILABLE`, `NO_ROUTE`), bukan ETA palsu (PRD 5.3).

## 6. Data dan state

### PostgreSQL

- Skema, tabel, indeks, dan retensi: `DATA_MODEL.md`.
- PostGIS dipakai untuk geometri rute, titik trip, laporan bahaya, dan pencarian radius (PRD 8).
- Semua waktu `timestamptz`; ID UUIDv7 (D-012).
- Migrasi versioned, tidak ada perubahan manual (prompt 3).

### Redis

| Key | Tipe | TTL | Isi |
|---|---|---|---|
| `convoy:{id}:pos:{userId}` | hash | 300 s | lat, lng, accuracy, heading, speed, recorded_at, seq |
| `convoy:{id}:presence` | hash | 120 s | userId → last_heartbeat |
| `convoy:{id}:members` | set | selama sesi | cache keanggotaan aktif |
| `ws:ticket:{jti}` | string | 60 s | userId, convoyId, sekali pakai |
| `rl:{scope}:{subject}` | counter | per jendela | rate limit |
| `idem:{userId}:{key}` | string | 24 jam | hash body + respons |
| `convoy:{id}:seq` | counter | selama sesi | urutan event |

Kunci posisi dihapus saat anggota keluar, dikeluarkan, atau konvoi berakhir (PRD 5.5 aturan lokasi). Tidak ada key posisi tanpa sesi aktif.

### Object storage

- Unggah langsung dari klien memakai signed PUT berbatas waktu; server memverifikasi metadata dan melakukan MIME sniffing setelah unggah.
- Media privat dibaca lewat signed GET berumur pendek; tidak ada URL publik permanen (PRD 5.10, 11.4).

## 7. Arsitektur Android

### 7.1 Modul

**Status saat ini: satu modul.** Implementasi ada di `android/app/` sebagai satu modul Gradle. Struktur `:core:*`/`:feature:*` di bawah ini adalah **target state**, bukan rencana aktif (D-043).

```text
:app                        # navigasi, DI graph, Application
:core:common                # Result, error model, dispatcher, formatter
:core:designsystem          # tema, komponen, token warna/teks
:core:network               # Retrofit, interceptor auth, serialisasi
:core:database              # Room: cache, draft, antrean trip
:core:location              # FusedLocation, filter akurasi, sampling adaptif
:core:maps                  # MapLibre, style, marker, kamera
:core:realtime              # WebSocket, reconnect, backoff, envelope
:feature:auth
:feature:home
:feature:routes
:feature:trips
:feature:convoy
:feature:chat
:feature:hazards
:feature:profile
:feature:settings
```

**Pemicu pemecahan.** Pecah ke struktur di atas hanya saat salah satu terjadi — bukan sebelumnya:

- build mulai lambat sampai mengganggu loop harian;
- developer saling menabrak berkas yang sama;
- ada kebutuhan reuse nyata antar fitur (mis. `core:maps` dipakai dua fitur).

Sebelum pemicu terpenuhi, pertahankan satu modul.

Aturan (berlaku setelah pemecahan): `feature` tidak bergantung pada `feature` lain; `feature` bergantung pada `domain` miliknya dan `core`. Implementasi `data` berada di dalam modul fitur atau modul data terpisah saat dibutuhkan, dan mengimplementasikan antarmuka repositori domain.

### 7.2 Lapisan per fitur

```text
presentation (Compose, ViewModel, UiState)
      ↓ memanggil use case
domain (model, repository interface, use case, aturan bisnis)
      ↑ diimplementasikan oleh
data (Retrofit/Room/WebSocket, mapper, cache)
```

ViewModel mengekspos `StateFlow<UiState>` dengan state: loading, content, empty, error(retryable), permissionDenied, offline/degraded, stale. Tidak ada akses langsung ke Retrofit atau Room dari Composable.

### 7.3 Tracking dan foreground service

State machine sesi:

```text
IDLE → PREPARING → RUNNING ⇄ PAUSED → FINISHING → FINISHED
             ↘ PERMISSION_DENIED        ↘ RECOVERABLE (app dibunuh OS)
```

- `PREPARING` meminta izin bertahap; `RUNNING` menjalankan `ForegroundService` bertipe `location` dengan notifikasi permanen (PRD 12).
- Sampling: 5 detik saat bergerak, 30 detik saat diam, adaptif saat hemat baterai; setiap perubahan akurasi diberi indikator (PRD 5.4, 11.3).
- Titik disimpan ke Room lebih dulu, lalu dikirim batch ke backend; kegagalan jaringan tidak menghapus data (PRD 11.2).
- Filter: tolak titik dengan akurasi di atas ambang, lompatan yang menghasilkan kecepatan tidak wajar, dan tandai `gap` saat GPS hilang tanpa interpolasi agresif (TRP-03, aturan pencatatan).
- Sesi yang tidak ditutup dipulihkan sebagai draft dan dikonfirmasi pengguna (BR-15, TRP-04).

### 7.4 Jaringan dan realtime

- Retrofit + OkHttp; header `Authorization` dari interceptor; token di Android Keystore/secure storage (PRD 11.4).
- WebSocket memakai envelope yang sama dengan `REALTIME_EVENTS.md`; reconnect exponential backoff dengan jitter, resubscribe, dan `since_seq` untuk menutup celah.
- Saat offline, UI menandai degraded dan tidak menampilkan posisi lama sebagai live (BR-14).

### 7.5 Peta

- MapLibre Native; style dan tile URL berasal dari konfigurasi, atribusi provider ditampilkan (MAP-06).
- Marker anggota hanya dirender dari event yang lolos otorisasi server; posisi stale diberi label waktu, bukan animasi menyamar sebagai live.
- Semua panggilan routing/geocoding lewat backend agar kunci provider tidak ada di perangkat (9.4).

## 8. Admin web

- Next.js + TypeScript, server-side session, RBAC di API admin.
- Fase 1: dashboard ringkas, pencarian akun, tindakan suspend/ban dengan alasan, review laporan bahaya, konfigurasi paket/feature flag/minimum version, audit log.
- Setiap tindakan sensitif menyimpan actor, target, waktu, alasan, before/after, request ID (PRD 5.14).

## 9. Worker dan pekerjaan asinkron

| Job | Pemicu | Idempotensi |
|---|---|---|
| Kirim push | Outbox `notification.created` | Kunci `notification_id + token` |
| Validasi media | Setelah unggah selesai | `media_asset_id` |
| Moderasi otomatis | Media/posting baru | `target_type + target_id + versi` |
| Ekspor poster/video | Permintaan pengguna | `export_job_id` |
| Rekonsiliasi billing | Terjadwal | `provider_txn_id` |
| Kedaluwarsa laporan bahaya | Terjadwal | `hazard_id + expires_at` |
| Pembersihan posisi live | Terjadwal + event keluar | TTL Redis, bukan job kritis |

Retry memakai backoff eksponensial dengan batas; pekerjaan yang gagal permanen masuk dead-letter dan memicu alert.

## 10. Observability

- Log JSON terstruktur dengan `requestId`, `userId` (ID internal, bukan email), `route`, `status`, `latency`; tidak ada token, koordinat presisi, plat, atau isi pesan.
- Metrik: latency p50/p95 per endpoint, error rate, reconnect WebSocket, stale location rate, kegagalan provider, kegagalan upload, status push, mismatch entitlement (PRD 13.2).
- Trace OpenTelemetry dari API ke database/Redis/provider.
- Crash reporting Android tanpa data sensitif; event analytics sesuai PRD 13.1.
- Audit log tidak boleh diedit atau dihapus lewat API aplikasi.

## 11. Deployment

- API dan worker dari image yang sama, dijalankan sebagai proses berbeda; migrasi dijalankan sebagai job sebelum rilis.
- Minimal dua replika API saat staging/production; WebSocket gateway memakai Redis pub/sub agar replika dapat menyiarkan event.
- Health check: `/health/live` (proses hidup) dan `/health/ready` (database + Redis).
- Backup PostgreSQL harian dan uji restore berkala (PRD 11.2); object storage memakai lifecycle policy.
- Region, ukuran instance, dan penyedia hosting ditentukan saat deployment; dokumen ini tidak mengarang angka kapasitas.

## 12. Mode kegagalan

| Kegagalan | Perilaku |
|---|---|
| Routing provider down | Coba fallback sesuai konfigurasi; bila gagal, tampilkan error transparan tanpa ETA |
| Redis down | Tolak update posisi live dengan error yang jelas; chat dan trip tetap berjalan lewat database |
| WebSocket terputus | Klien reconnect dengan backoff; UI menampilkan status; pesan diantrekan lokal |
| GPS hilang | Simpan `gap`, hentikan penambahan jarak, tampilkan status akurasi |
| Storage penuh/quota | Tolak unggah dengan kode `QUOTA_EXCEEDED`; tidak menghapus media lama otomatis |
| Billing verification gagal | Entitlement tidak berubah; status `pending` dan rekonsiliasi |
| Leader disconnect | Co-leader mengambil alih sesuai BR-07; bila tidak ada, konvoi menunggu leader |

## 13. Alur utama

### 13.1 Autentikasi dan sesi

```text
Android                    Identity Provider              Backend
  |-- login (SDK OIDC) --------->|                           |
  |<-- ID token + refresh -------|                           |
  |-- POST /v1/auth/session (Bearer) ----------------------->|
  |                             |<-- JWKS, verifikasi iss/aud/exp --|
  |                             |    upsert users(auth_uid=sub)    |
  |<-- user + requiredConsents ------------------------------|
  |-- POST /v1/me/consents ---------------------------------->|
  |-- GET /v1/me -------------------------------------------->|
```

Refresh token ditangani SDK identitas di perangkat dan disimpan aman; backend tidak menerbitkan token sendiri dan tidak menerima `userId` dari body. Logout mencabut refresh token dan `device_tokens` perangkat tersebut.

### 13.2 Lokasi live konvoi

```text
Android (FGS)              Backend                      Redis                  Anggota lain
  |-- POST /v1/realtime/ticket -->| cek anggota/status    |                       |
  |<-- ticket (60 s, sekali) -----|                       |                       |
  |== wss handshake + ticket ==============================>|                       |
  |-- convoy.location.updated --->| validasi consent      |                       |
  |                              |-- HSET pos TTL 300s -->|                       |
  |                              |-- siarkan ke room ------------------------------>|
  |<-- convoy.location.updated (anggota lain) -------------------------------------|
  |                              |-- job stale 10s ------>|                       |
  |<-- convoy.location.stale -----------------------------|                       |
  |-- leave / convoy end ------->| DEL pos + cabut room  |                       |
```

Tidak ada jalur penulisan posisi ke PostgreSQL. Bila Redis tidak siap, gateway menolak update dengan error yang dapat di-retry, bukan menyimpan diam-diam.

### 13.3 Pencatatan trip

```text
Android (Room + FGS)                 Backend                     PostgreSQL
  |-- POST /v1/trips ----------------->| cek BR-01               |
  |<-- tripId + status ---------------|                         |
  |-- titik lokal (Room)              |                         |
  |-- POST /v1/trips/{id}/points ----->| validasi, filter, upsert |
  |                                   |-- trip_points (partisi) ->|
  |<-- accepted/duplicates/rejected --|                         |
  |-- POST /v1/trips/{id}/finish ----->| hitung ulang jarak      |
  |<-- ringkasan trip ----------------|-- trips + geometri ------>|
```

Titik disimpan lokal lebih dulu; kegagalan jaringan tidak menghapus data. Sesi yang tidak ditutup dipulihkan sebagai `recovered` dan dikonfirmasi pengguna (BR-15).

### 13.4 Siklus konvoi

```text
Leader                     Backend                         Anggota
  |-- POST /v1/convoys ------->| buat convoy + invite hash    |
  |<-- convoy + kode sekali ---|                              |
  |                           |<-- POST /v1/convoys/join ----| (kode, kapasitas, blokir)
  |                           |--- convoy.member.joined ---->|
  |-- POST /{id}/start ------>| cek kapasitas entitlement    |
  |                           |--- convoy.status.changed --->|
  |-- rute/chat/posisi ========|==============================|
  |-- POST /{id}/pause ------->|--- status.changed ---------->|
  |-- POST /{id}/end --------->| DEL posisi, cabut room       |
  |                           |--- convoy.member.left ------>|
```

Status hanya berubah lewat transisi yang divalidasi; semua anggota menerima `version` yang sama. Leader yang terputus ditangani aturan handoff (BR-07).

## 14. Yang belum diputuskan

- Provider tile/routing/geocoding/cuaca dan biayanya (PRD 17 butir 3) — memblokir exit criteria Fase 0.
- Identitas merek, domain, dan package name final (PRD 17 butir 1).
- Kebijakan retensi dan legal (PRD 17 butir 5, 10).
- Kapasitas dan harga paket resmi (PRD 17 butir 4).

Detail kontrak: `API_CONTRACT.md`, `REALTIME_EVENTS.md`, `DATA_MODEL.md`, `SECURITY_AND_PRIVACY.md`.

## 15. Implementasi Phase 2 dan batas runtime

- **Satu proses fanout.** `RealtimeHub` menyimpan koneksi di memori proses. Redis dipakai untuk tiket, posisi, presence, urutan, buffer event, dan rate limit, tetapi **bukan pub/sub**. Dua replika API akan memiliki fanout terpisah; deployment multi-replika belum didukung sampai pub/sub atau adaptor sticky ditambahkan.
- **Fallback memori.** Tanpa `REDIS_URL`, development/test memakai `MemoryRealtimeStore` satu proses. Produksi mewajibkan `REDIS_URL`; fallback tidak boleh dipakai sebagai klaim ketahanan.
- **Android.** Klien WebSocket menangani tiket baru, `sinceSeq`, deduplikasi `id`, backoff eksponensial, ping, dan close code akses. Berbagi lokasi konvoi berjalan selama proses aplikasi/ViewModel aktif; **belum** memakai foreground service khusus konvoi seperti tracking trip. Karena itu berbagi lokasi berhenti saat proses aplikasi dibunuh, dan perilaku ini belum diuji pada perangkat.
- **Peta.** Marker anggota hanya dibuat dari snapshot/event server yang sudah difilter consent. Rute bersama diambil dari `GET /v1/routes/{id}` (pemilik atau anggota aktif konvoi) dan digambar sebagai LineString di atas style. Gaya peta tetap berasal dari konfigurasi; tanpa `RJ_MAP_STYLE_URL`, UI menampilkan state konfigurasi, bukan peta, rute, atau marker palsu.
- **Provider.** Routing/geocoding produksi belum dikonfigurasi; preview rute tetap 503 eksplisit tanpa fallback palsu. Konvoi dapat menyimpan `routeId` yang sudah dimiliki leader/co-leader.
- **Belum termasuk.** Chat, voice/PTT, hazard, billing, push notification konvoi, deep link undangan di Android, dan dashboard admin belum diimplementasikan pada Phase 2.

Laporan bukti dan batasan: `PHASE_2_REPORT.md`.

## 16. Penyimpanan media (Phase 6.1)

Bucket bersifat privat. API tidak pernah meneruskan kredensial storage ke klien; klien hanya menerima URL SigV4 berumur pendek.

Alur unggah:

1. `POST /v1/media/uploads` memvalidasi tujuan, tipe, ukuran, dan checksum SHA-256, lalu membuat baris `media_assets` berstatus `pending` dengan key `media/{ownerId}/{mediaId}.{ext}` yang seluruhnya dibuat server.
2. Server menandatangani `PutObject` dengan AWS SDK v3 (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`), menyertakan header `content-type` dan `if-none-match: *` di `X-Amz-SignedHeaders`, dan mengembalikan URL plus daftar header wajib.
3. Klien melakukan `PUT` langsung ke storage. Signature menolak tipe konten yang berbeda dan menolak menimpa objek yang sudah ada (412).
4. `POST /v1/media/uploads/{id}/complete` tidak menerima ukuran atau tipe dari klien. Server melakukan `HEAD` (keberadaan, `ContentLength`, `ContentType`), lalu membaca objek sebagai stream untuk menghitung SHA-256 dan memeriksa magic bytes. Baru setelah semuanya cocok, baris diubah menjadi `ready` dalam satu `UPDATE ... WHERE status = 'pending'` sehingga penyelesaian ganda idempoten.
5. `GET /v1/media/{id}/url` mengembalikan URL aplikasi bertanda tangan; `GET /v1/media/{id}/access` memverifikasi tanda tangan itu dan mengembalikan `downloadUrl` SigV4 berumur 60 detik.

Penghapusan memakai transactional outbox `media_deletion_outbox`. Transaksi yang menghapus metadata (akun, purge sosial, hapus album) juga memasukkan setiap `object_key`. Worker mengambil baris dengan `FOR UPDATE SKIP LOCKED`, menghapus objek, lalu memverifikasi dengan `HEAD` bahwa objek benar-benar tidak ada. Kegagalan dicatat dengan `attempts`, `last_error`, dan backoff eksponensial; setelah batas percobaan baris menjadi `failed` (dead-letter).

Adapter storage ada di `backend/src/media/object-storage.ts`; verifikasi di `media.service.ts`; outbox dan worker di `media/deletion-outbox.ts`.

## 17. Storage lifecycle dan integrasi Android (Phase 6.2)

Phase 6.1 menyediakan `S3ObjectStorage`, SigV4, upload intent, verifikasi HEAD +
SHA-256, dan transactional outbox. Phase 6.2 menutup siklus hidupnya; pipeline
tersebut tidak dibangun ulang.

### 17.1 Siklus hidup upload

```
POST /v1/media/uploads        → media_assets(status=pending, upload_expires_at)
  reserve quota (rentang CAS)
PUT presigned                 → objek di bucket privat
POST /uploads/:id/complete    → HEAD + SHA-256 + magic bytes → status=ready
```

Kegagalan pada tahap mana pun berakhir di salah satu status terminal:
`rejected` (verifikasi gagal), `expired` (jendela unggah lewat), atau `deleted`.

### 17.2 Pembersihan upload kedaluwarsa

`UploadCleanupService.cleanupExpired()` berjalan periodik (default 300 detik,
`MEDIA_UPLOAD_CLEANUP_INTERVAL_SECONDS`) dan hanya menyentuh baris `pending`.

Urutannya penting:

1. `HEAD` objek **sebelum** transaksi apa pun — tidak ada transaksi database yang
   tertahan selama menyentuh storage.
2. Transisi status memakai CAS
   `id + status='pending' + object_key + upload_expires_at <= now()`.
   `object_key` ikut dijaga karena retry klien dapat me-*re-arm* baris yang sama
   dengan key baru; hasil HEAD yang basi tidak boleh meng-expire intent baru.
3. Enqueue outbox berada di transaksi yang sama dengan transisi status.
4. Reservasi kuota dilepas setelah commit (idempoten; `reconcile` memperbaiki
   bila proses mati di antaranya).

Baris `ready` tidak pernah dipilih, sehingga media siap tidak dapat terhapus
oleh pembersihan.

### 17.3 Worker penghapusan terjadwal

`MediaDeletionWorker.startScheduled()` dijalankan dari `main.ts` hanya ketika
konfigurasi storage lengkap. Klaim job memakai
`FOR UPDATE SKIP LOCKED`, sehingga beberapa instance backend dapat berjalan
bersamaan tanpa menghapus objek yang sama dua kali. Job yang ditinggal proses
mati diklaim ulang setelah lease 10 menit. Kegagalan di-retry dengan backoff
eksponensial (`base * 2^(n-1)`, maksimum 3600 detik) dan setelah
`MEDIA_DELETION_MAX_ATTEMPTS` berpindah ke status `failed` (dead-letter).
`status()` melaporkan jumlah `pending/processing/done/failed`, `lastRunAt`, dan
`lastResult` untuk monitoring. `stopScheduled()` menunggu batch berjalan selesai.

### 17.4 Kuota penyimpanan

`storage_quotas` menyimpan `quota_bytes` dan `reserved_bytes`. `used_bytes`
**selalu diturunkan** dari `media_assets` berstatus `ready`, sehingga penghapusan
media otomatis membebaskan ruang tanpa pembukuan kedua yang bisa menyimpang.
Reservasi memakai satu UPDATE bersyarat: hanya permintaan yang totalnya masih
muat yang berhasil, sisanya menerima `409 STORAGE_QUOTA_EXCEEDED`. Tidak ada
angka ukuran dari klien yang dipercaya — `complete` memakai panjang objek hasil
HEAD.

### 17.5 Akses unduh

`GET /v1/media/:id/url` (terautentikasi) memvalidasi visibilitas lewat
`MediaService.accessible()` lalu menerbitkan capability URL
`/v1/media/:id/access?expires=&signature=`. Tanda tangan HMAC-SHA256 terikat
pada `id` dan `expires`, dibandingkan dengan `timingSafeEqual`. Endpoint akses
tidak memerlukan bearer token — tanda tangan adalah grant-nya — dan hanya
mengembalikan presigned GET berumur 60 detik. Bucket tetap privat.

### 17.6 Scanning media

`MediaScanner` adalah antarmuka; `NoOpMediaScanner` melaporkan
`available() = false` dan media tetap `unscanned`. Tidak ada provider
antivirus/CSAM/moderation yang terhubung, dan media tidak pernah ditandai
`clean` tanpa pemindaian nyata.

## 18. Penghapusan media dan akuntansi kuota (Phase 6.3)

### 18.1 Siklus hidup lengkap

```
pending ──complete──→ ready ──delete──→ deleting ──worker verifies──→ deleted
   │                    │                  │
   └──expire──→ expired  └──reject──→ rejected
```

`deleting` adalah status antara yang penting: metadata sudah ditandai, tetapi byte
masih ada di object storage. Kuota menghitungnya sebagai pemakaian sampai worker
membuktikan objek hilang dan memindahkan baris ke `deleted`.

### 18.2 Reference management

Sebelum media boleh dihapus, `MediaService.referencesOf()` memeriksa setiap tabel
yang menunjuk ke `media_assets`:

| Tabel | Kolom | Perilaku |
| --- | --- | --- |
| `post_media` | `media_id` | media lampiran post |
| `trip_photos` | `media_id` | foto trip |
| `posters` | `media_id` | poster journey |
| `hazard_reports` | `photo_media_id` | foto laporan bahaya |
| `rider_profiles` | `avatar_media_id` | avatar (dibaca feed) |
| `users` | `avatar_media_id` | cermin untuk `/v1/me` |
| `vehicles` | `photo_media_id` | foto kendaraan |
| `albums` | `cover_media_id` | sampul album |
| `media_assets` | `album_id` | keanggotaan album |

`DELETE /v1/media/:id` menolak dengan `409 MEDIA_IN_USE` bila ada referensi.
Tidak ada penghapusan paksa: pemanggil harus melepas referensinya lebih dulu.

Penggantian avatar dan foto kendaraan berjalan dalam satu transaksi: pointer
diperbarui, lalu `detachAndRelease()` menghitung ulang referensi **setelah**
detach. Media lama hanya masuk `deleting` bila benar-benar tidak ada lagi yang
menunjuk ke sana, sehingga mengganti avatar tidak pernah menghapus foto yang
dipakai di tempat lain.

### 18.3 Akuntansi kuota

| Status | Dihitung sebagai |
| --- | --- |
| `pending` | `reservedBytes` (ukuran intent, belum diverifikasi) |
| `ready` | `usedBytes` |
| `deleting` | `usedBytes` (masih di storage) |
| `expired` / `rejected` | tidak dihitung; reservasi dilepas |
| `deleted` | tidak dihitung |

`usedBytes = readyBytes + deletionPendingBytes`, dan `availableBytes =
quotaBytes - usedBytes - reservedBytes`. Ketiga query (baca kuota, reservasi,
rekonsiliasi) memakai daftar status yang sama supaya tidak ada endpoint yang
menghitung berbeda.

### 18.4 Observability worker

`GET /v1/admin/media/workers` (AuthGuard + AdminGuard) mengembalikan:

- `deletion`: `status` (`healthy` / `degraded` / `unavailable`), `pending`,
  `processing`, `done`, `failed`, `oldestPendingSeconds`, `lastSuccessAt`,
  `lastFailureAt`, `lastError`, `scheduled`, `running`, `lastRunAt`, `lastResult`.
- `uploadCleanup`: status, jadwal, hasil terakhir, error terakhir.
- `scanning`: provider, ketersediaan, jumlah `unscanned`/`clean`/`quarantined`/`failed`.

Tidak ada object key, signed URL, kredensial, atau metadata pengguna di response.

`degraded` muncul saat ada dead-letter atau job tertua lebih dari 10 menit;
`unavailable` berarti scheduler tidak berjalan sehingga backlog tidak akan
pernah dibersihkan sendiri.

### 18.5 Scanning dan karantina

`MediaScanner` memisahkan dua hal yang sering dicampur:

- **malware scanning** — `ClamAvMediaScanner` berbicara protokol `INSTREAM` ke
  clamd (`MEDIA_SCANNER=clamav`, `CLAMAV_HOST`, `CLAMAV_PORT`).
- **content moderation** — belum ada provider; `moderation_status` tetap
  terpisah dan tidak diisi oleh scanner malware.

`MediaScanWorker` mengklaim baris `ready` + `unscanned` dengan `SKIP LOCKED`,
memberi lease 5 menit, dan menulis hasil: `clean`, `quarantined`, atau
`scan_failed`. Kegagalan sementara mengembalikan baris ke `unscanned` dengan
backoff; setelah `MEDIA_SCAN_MAX_ATTEMPTS` menjadi `scan_failed`. Tidak ada jalur
yang mengubah media menjadi `clean` tanpa hasil scan nyata.

Kebijakan baca bersifat fail-closed: pengguna selain pemilik hanya dapat
mengambil media bila `scan_status = 'clean'`. Media `unscanned`,
`scan_failed`, dan `quarantined` tidak dapat diakses publik; pemilik tetap dapat
melihat miliknya sendiri untuk mengetahui statusnya.

## 19. Reliability dan verifikasi (Phase 6.4)

Phase 6.4 tidak menambah fitur produk; ia menutup celah operasional yang
ditemukan di 6.3.

**Pemulihan penghapusan.** `MediaDeletionWorker.reconcileStale()` mencari baris
`media_assets.status='deleting'` yang lebih tua dari
`MEDIA_DELETION_STALE_SECONDS` dan tidak punya job `pending`/`processing`. Hasil
`HEAD` menentukan nasibnya: objek masih ada → job di-requeue (atau dead letter
yang sama di-reset); objek sudah hilang → baris menjadi `deleted`. Baris tidak
pernah kembali ke `ready`, karena itu akan menghidupkan kembali konten yang
sudah diminta dihapus. Setiap tindakan dicatat di `media_deletion_ops_log`.

**Pembatalan.** `POST /v1/media/:id/cancel-deletion` mengunci baris media dan
baris outbox `FOR UPDATE`. Pembatalan hanya sah bila job `pending`, `attempts=0`,
dan objek belum disentuh. Setelah worker mengklaim, jawabannya `409
MEDIA_DELETION_ALREADY_CLAIMED`; setelah objek hilang, `409
MEDIA_DELETION_COMPLETED`. Job yang dibatalkan dihapus dan jejaknya disimpan di
ops log (bukan dihapus diam-diam).

**Moderasi terpisah dari scanning.** `media_assets.moderation_status`
(`not_required`, `pending_review`, `approved`, `rejected`, `hidden`) tidak pernah
ditulis oleh scanner, dan `scan_status` tidak pernah ditulis oleh reviewer.
Konten komunitas masuk antrean saat upload selesai; media pribadi (avatar, foto
kendaraan) ditandai `not_required`. Visibilitas publik mensyaratkan
`scan_status='clean'` **dan** `moderation_status IN ('approved','not_required')`.
`media_moderation_log` menyimpan siapa, kapan, alasan, dan status sebelum/sesudah.

**Alerting.** `AlertService` mengevaluasi kondisi worker dan menulis satu baris
per jenis ke `ops_alert_events` (`UNIQUE(kind)`), sehingga kondisi berulang
menaikkan `occurrences` alih-alih membuat baris baru. Notifikasi dibatasi
cooldown dan dicatat di `last_notified_at`; kondisi yang hilang menjadi
`resolved`. Pengiriman berada di balik `AlertNotifier`; implementasi saat ini
no-op yang jujur melaporkan `available() === false`.
