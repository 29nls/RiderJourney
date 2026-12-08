# PRODUCT PARITY — aplikasi pendamping touring motor

Spesifikasi **tingkat perilaku** untuk aplikasi "pendamping konvoi motor", plus analisis celah terhadap repository ini.

## Provenance dan batas

- Referensi hanya metadata manifest/library sebuah aplikasi sebanding: layanan lokasi foreground dengan lokasi latar, layanan mikrofon foreground untuk suara grup di LiveKit/WebRTC + audio Bluetooth, push FCM, peta MapLibre dengan gaya street/terrain/satellite/hybrid, auth ala Firebase dan sinkron realtime; tambahan: marker rider 3D, kamera + segmentasi on-device + stiker, pemutar musik, perekaman layar, iklan.
- **Tidak menyalin apa pun**: tidak ada kode, aset, string, endpoint API, atau merek pihak ketiga yang diambil atau di-decompile. Yang dipetakan hanya perilaku yang teramati, ditulis ulang sebagai kebutuhan kita (lihat D-049).
- Status: dokumen ini tidak mengubah kebutuhan PRD; bila berbeda, `PRD_RiderJourney.md` menang.

## 1. User stories dan acceptance criteria

### 1.1 Siklus hidup konvoi (convoy lifecycle)

- **US-CNV-1** — Sebagai *road captain*, saya membuat konvoi, mengundang lewat kode, dan menutupnya saat selesai, supaya perjalanan terkoordinasi.
- **US-CNV-2** — Sebagai *anggota*, saya bergabung/meminta bergabung dan tahu kapan saya aktif.
- **US-CNV-3** — Sebagai *road captain*, saya mengangkat co-leader supaya kepemimpinan tidak hilang bila saya terputus.

Acceptance criteria:
- Konvoi punya status jelas (draft/lobby/active/paused/completed/cancelled); status terminal tidak menerima koneksi.
- Undangan unik, dapat dicabut, dan berakhir; kapasitas dicek server, bukan klien.
- Permintaan bergabung tidak langsung aktif; leader/co-leader menyetujui.
- Bila semua socket leader terputus, kepemimpinan berpindah ke co-leader/anggota aktif terlama, tercatat di audit, dan disiarkan ke anggota.
- Semua keputusan (kapasitas, peran, kepemimpinan) berasal dari server.

### 1.2 Live location (peta konvoi)

- **US-LL-1** — Sebagai anggota, saya melihat posisi anggota lain di peta saat konvoi berjalan.
- **US-LL-2** — Sebagai pengguna, saya mengontrol apakah saya berbagi lokasi, dan tahu bila data basi.

Acceptance criteria:
- Hanya anggota **aktif** yang berhak menerima posisi; anggota yang keluar/dikeluarkan langsung kehilangan akses.
- Posisi lebih tua dari ambang ditandai **stale**, bukan ditampilkan sebagai live.
- Berbagi opt-in per sesi; menghentikan berbagi berefek langsung.
- Lokasi hanya ada selama sesi; tidak ada key posisi tanpa sesi aktif.
- Identitas pengirim diambil dari tiket sesi, **bukan** dari payload klien (klien tidak dapat mengirim atas nama orang lain).

### 1.3 Voice intercom

- **US-VC-1** — Sebagai anggota konvoi, saya bicara ke grup saat berkendara.
- **US-VC-2** — Sebagai pengguna, saya dikendalikan dengan tombol besar, tahu saat mengirim, dan audio rute/navigasi tetap diprioritaskan.

Acceptance criteria:
- Hanya anggota aktif yang mendapat token kanal suara.
- Status transmit terlihat; mik hanya aktif saat ditekan/bicara.
- Suara dapat dipadamkan; audio tidak menutup navigasi maupun PTT.
- Reconnect tidak menggandakan peserta.
- Perilaku audio Bluetooth diuji di perangkat; tidak diklaim dari CI.

### 1.4 Trip history

- **US-TH-1** — Sebagai rider, saya merekam perjalanan dengan layar mati/background dan meninjau ringkasannya.
- **US-TH-2** — Sebagai rider, saya melihat detail (peta rute, waktu, jarak, durasi, kendaraan).

Acceptance criteria:
- Sesi punya ID/status/waktu mulai; transisi tervalidasi; tidak berakhir hanya karena app di-background.
- Titik disimpan lokal lebih dulu lalu dikirim batch; gagal jaringan tidak menghapus data.
- Perhitungan mengabaikan lonjakan tak wajar dan menandai gap GPS.
- Sesi yang tidak ditutup dipulihkan sebagai draft.
- Riwayat default privat; pembagian hanya atas tindakan pemilik.

### 1.5 Share / media

- **US-SM-1** — Sebagai rider, saya menyimpan/membagikan momen (foto/video) dari perjalanan.
- **US-SM-2** — Sebagai pengguna, saya mengontrol siapa yang melihat media saya.

Acceptance criteria:
- Unggah lewat URL bertanda tangan berbatas waktu; server memverifikasi ukuran/tipe/checksum.
- Media privat hanya lewat URL berumur pendek; tidak ada URL publik permanen.
- Moderasi dan pemindaian malware terpisah; media belum bersih tidak diakses penonton lain.
- Kuota per pengguna dihitung server.

### 1.6 Safety (left-behind alerts, SOS)

- **US-SF-1** — Sebagai anggota, saya diberi tahu bila anggota tertinggal dari konvoi.
- **US-SF-2** — Sebagai pengguna, saya punya cara cepat memanggil bantuan saat keadaan darurat.

Acceptance criteria:
- Peringatan tertinggal dihitung dari posisi/kecepatan anggota relatif konvoi, dengan sumber dan waktu, tanpa menutupi seluruh peta.
- Tidak mengklaim menghubungi layanan darurat resmi tanpa integrasi nyata; kontak darurat privat dan tidak terlihat komunitas.
- Aksi SOS tidak boleh mengungkap lokasi presisi ke selain penerima yang berhak.

## 2. Gap table

| Capability | Ada di repo | Bukti | Belum ada | Effort |
|---|---|---|---|---|
| Siklus hidup konvoi | Ya, backend + Android | `backend/src/convoys/convoys.service.ts`, `convoys.controller.ts`; `migrations/0002_convoys.sql`, `0015_convoy_realtime.sql`; `android/.../ui/ConvoyScreen.kt`, `ConvoyViewModel.kt`, `data/ConvoyRepository.kt` | Peran road_captain/sweeper sudah ada di backend (D-050); agenda, deep link undangan | S |
| Live location | Ya (backend D-050; Android peta anggota D-052) | `backend/src/realtime/*`, `convoys.service.ts`; `migrations/0015_convoy_realtime.sql`; `android/.../data/realtime/ConvoyRealtimeClient.kt`, `ui/components/RiderMap.kt` (role/heading/stale + jarak ke leader), `domain/Geo.kt`, `domain/ConvoyConnection.kt` | FGS khusus konvoi (D-036); marker 3D; uji process death | M |
| Voice intercom | Backend diperluas (cap, rate limit, leave/kick/end cleanup, D-051) | `backend/src/voice/voice.controller.ts`, `voice.service.ts`, `livekit-admin.ts`; `android/.../data/voice/LiveKitVoiceSession.kt`, `VoiceSession.kt`; `ui/VoiceSection.kt`, `VoiceViewModel.kt` | Android FGS microphone + state machine/PTT/open-mic/token refresh ada (D-053, belum diuji); wiring service↔Compose, noise suppression konkret, dan uji perangkat masih terbuka | L |
| Trip history | Ya backend + Android (waypoint/RDP/sharing D-054) | `backend/src/trips/trips.controller.ts`, `trips.service.ts`; `android/.../ui/TripsScreen.kt`, `TripViewModel.kt`, `data/TripRepository.kt`, `data/TripRecorder.kt`, `data/local/TripDatabase.kt`, `work/TripSyncWorker.kt`, `location/TripTrackingService.kt`, `domain/GpsFilter.kt`, `TripStateMachine.kt` | Uji perangkat (process death, jaringan); replay/poster klien | M |
| Share / media | Backend penuh; klien sebagian | `backend/src/media/*`, `posts/*`, `albums/*`, `posters/*`, `replay/*`; `android/.../data/MediaRepository.kt`, `MediaUploadWorker.kt`, `ui/components/MediaImage.kt` | Composer post/video & UI album di Android (BLOCKED di laporan fase) | L |
| Safety: bahaya | Ya | `backend/src/hazards/*`; `android/.../ui/HazardScreen.kt`, `HazardViewModel.kt` | Reputasi (SAF-03), peringatan navigasi (SAF-04) | M |
| Safety: left-behind alert | Tidak | — | Deteksi tertinggal + notifikasi | L |
| Safety: SOS + kontak darurat | Tidak | `CONTACT_ENCRYPTION_KEY` (env) saja; SAF-06/07 belum ada | Endpoint + UI SOS; penyimpanan kontak privat | L |
| Push FCM | Sebagian (convoy invite/started/ended/behind + opt-out, D-054) | `backend/src/notifications/notifications.service.ts`, `notifications.dto.ts`; hooks di `convoys/convoys.service.ts` & `realtime/realtime.gateway.ts` | Kredensial FCM nyata + verifikasi delivery (best-effort, off tanpa `FCM_SERVER_KEY`) | M |
| Peta 3 gaya (street/terrain/satellite/hybrid) | Tidak | hanya satu `MAP_TILE_STYLE_URL` | Pemilih gaya + atribusi per gaya | S |
| Marker rider 3D | Tidak | — | Render 3D/heading di peta | M |
| Kamera + segmentasi + stiker | Tidak | — | Kamera in-app, segmentasi on-device, stiker | L |
| Pemutar musik | Tidak | — | Player + prioritas audio | M |
| Perekaman layar | Tidak | — | MediaProjection + izin | M |
| Iklan | Tidak | — | SDK iklan (kebijakan privasi) | S |
| Auth ala Firebase | Sebagian | `backend/src/auth/oidc-verifier.ts` (generik), D-046 | IdP nyata + provisioning akun | M |

Effort: **S** = hari, **M** = minggu, **L** = butuh kerja lintas-lapisan + perangkat/kredensial.

## 3. Usulan scope parity v1

**v1 parity = siklus hidup konvoi + peta live + voice intercom + riwayat trip.** Sisanya di belakang flag (default-off).

- Modul tanpa klien tetap off (D-044): feed/social, communities, posts, rewards, billing.
- Di luar v1, di balik flag: media/album/post (share), left-behind alert, SOS, peta 3 gaya, marker 3D, kamera/segmentasi/stiker, musik, perekaman layar, iklan.
- Prasyarat v1 yang belum tuntas: FGS lokasi konvoi (D-036), kredensial LiveKit + audio Bluetooth di perangkat, verifikasi perangkat untuk GPS/offline.

Dicatat sebagai **D-048** di `docs/DECISIONS.md`.

## 4. Risiko privasi/keamanan per capability

| Capability | Risiko | Aset/data | Kontrol wajib |
|---|---|---|---|
| Live location | Kebocoran posisi presisi → risiko fisik; retensi berlebih | Posisi live (Redis, TTL) | Opt-in per sesi; anggota aktif saja; tiket terikat identitas; TTL + hapus saat keluar; stale bukan live; tanpa koordinat di log/analitik |
| Voice intercom | Mikrofon terbuka tanpa sepengetahuan; audio latar | Audio (LiveKit) | Izin mikrofon eksplisit; indikator transmit; token hanya untuk anggota aktif; tanpa perekaman tanpa izin |
| Konvoi/trip history | Pola perjalanan, rumah, rutinitas | Titik GPS, riwayat | Default privat; pembagian atas tindakan pemilik; retensi terjadwal; penghapusan akun mencakup turunan |
| Share/media | Konten berbahaya, MIME palsu, penyalahgunaan | Media | URL bertanda tangan berbatas waktu; verifikasi server; pemindaian + moderasi terpisah; kuota |
| Left-behind / SOS | Pengungkapan lokasi saat darurat; klaim layanan darurat | Posisi, kontak darurat pihak ketiga | Penerima berhak saja; kontak terenkripsi & privat; tidak mengklaim panggilan darurat resmi tanpa integrasi |
| **Minors** | Anak di bawah umur berbagi lokasi/audio | Semua di atas | Gate usia + kebijakan; default berbagi off; tidak menargetkan anak; tinjauan legal sebelum rilis |
| Retensi | Data lokasi/pesan/media tersimpan terlalu lama | Semua | Kebijakan retensi terjadwal (D-017, `retention.service.ts`); audit penghapusan; bukti backup tidak menghidupkan akun terhapus |
| Iklan (di luar v1) | Pelacakan lintas-aplikasi, data presisi | ID iklan | Tidak ada iklan di v1; bila masuk, tanpa koordinat presisi + consent |

## 5. Yang sengaja tidak dilakukan

- Menyalin UI, string, endpoint, aset, atau merek pihak ketiga.
- 3D marker, kamera/segmentasi/stiker, musik, perekaman layar, iklan pada v1.
- Klaim "terverifikasi" untuk pengujian perangkat yang belum dijalankan (LiveKit, Bluetooth, lokasi latar, FGS).
