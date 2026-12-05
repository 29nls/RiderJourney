# Penyelarasan Konsep: RiderJourney vs TouringGo 2.1.1

Tangkap: 4 Desember 2026 UTC.
Sifat: inspeksi statis, bukan spesifikasi resmi, bukan pengujian runtime.
Tujuan: memastikan RiderJourney mengikuti kategori konsep TouringGo tanpa menyalin merek, aset, endpoint privat, atau kode.

## 1. Status akses

- Sumber: halaman unduh APKPure `com.touringgo`, tautan langsung `https://d.apkpure.com/b/XAPK/com.touringgo?versionCode=58` untuk 2.1.1 dan `?versionCode=54` untuk 2.0.2.
- Kedua XAPK berhasil diunduh dan diekstrak. Paket tidak dipasang, tidak dijalankan, dan tidak dilakukan tangkapan trafik.
- `rea inspect-android-package` menolak XAPK langsung, jadi inspeksi memakai `com.touringgo.apk` dari dalam XAPK.
- `rea inspect-apk-signature` berhasil pada base APK kedua versi.

## 2. Bukti artifak

- XAPK 2.0.2, 85.135.286 byte, SHA-256 `4ab46f18f33e3d094b791bfb8529c5b4287bd2bfd415fd2977905de1f906d803`.
- Base APK 2.0.2, 54.946.946 byte, SHA-256 `96cc782278b865a750ef7ba8062ca760d6ef11aaa7166296557d55b5b7105461`.
- REA package 2.0.2: `ev_b2ff5b2564a1c1640e0c71764e7814d122b9c2beb428be834cfd9efd4bfc0a69`.
- REA signature 2.0.2: `ev_1ff089eca6ede2802fa6f1f7861d2267bf9a5d4dd0ba15761054c5a4caa99249`.
- XAPK 2.1.1, 108.485.614 byte, SHA-256 `bdc17da384997d5d0d8eadb754d4f98b313e20979aca9c665276b053389acdec`.
- Base APK 2.1.1, 60.982.284 byte, SHA-256 `4a634b822660a6bc7b148aa738ca108ae02882d9919ec913b1b6626a013b5337`.
- REA package 2.1.1: `ev_ea05c1c144d3ad781f941c9a9507b9410f857b75cc629edf317a41591c46b44a`.
- REA signature 2.1.1: `ev_817f5ea3a6f19aa41cb59b4a2870a456f371c22e2ac70e8186a54246c4d586dd`.
- Manifest 2.1.1: `com.touringgo`, versi 2.1.1, version code 58, minSdk 26, targetSdk 36.
- Sertifikat tanda tangan: SHA-256 `0f0fd0ab433801029a0671e13ef9a09ef762adf5add85b1484f70d9338bb7fec`, subjek `C=US, ST=California, L=Mountain View, O=Google Inc., OU=Android, CN=Android`, berlaku 18 Juli 2026 sampai 18 Juli 2056, skema v2 dan v3, digest cocok, algoritma RSA/SHA-512. Ini konsisten dengan Play App Signing.

## 3. Delta versi 2.0.2 ke 2.1.1

- Kelas: 23.653 menjadi 24.751. Resource: 695 menjadi 720.
- String endpoint unik `/api/`: 250 menjadi 255, dengan 249 bersama.
- Penambahan yang terbaca: `/api/billing/my-subscriptions`, `/api/install-source`, `/api/install-source/status`, `/api/users/block`, `/api/users/unblock`.
- Fragmen `/api/C` dan `/api/identity/v` berasal dari pemotongan string, bukan endpoint yang dapat disimpulkan.
- Kesimpulan: tidak ada pergeseran konsep inti. Penambahan berada di monetisasi dan moderasi akun. Baseline PRD 2.0.2 tetap sah untuk kategori fitur; 2.1.1 dipakai sebagai cross-check, bukan alasan menulis ulang PRD.

## 4. Topologi dan stack yang teramati

- Distribusi: XAPK dengan split ABI `arm64_v8a` dan densitas `xxhdpi`; 2.1.1 juga membawa split `en`.
- Host pertama: `https://api.touringgoapp.com`, `wss://api.touringgoapp.com/livekit`, `http://touringgoapp.com`, `https://www.touringgoapp.com`.
- Host pendukung: `https://api.open-meteo.com/v1/forecast`, `https://geocoding-api.open-meteo.com/v1/search`.
- IP mentah yang tertanam: `http://103.103.22.93:2322`, `:8002/route`, `:8002/trace_attributes`, `:8010`, serta `http://103.103.23.208` dan `:3001`. Status produksi tidak diverifikasi.
- Komponen milik aplikasi: `MainActivity`, `ShareMapsActivity`, `LocationService`, `VoiceService`, `TouringGoMessagingService`, `MusicPlayerService`, `ScreenRecordService`.
- Stack: Kotlin dan Compose Material 3, Room, Firebase Auth/Messaging/Storage/Firestore/Remote Config/App Check/Installations, MapLibre, LiveKit, Media3, CameraX, Filament, MLKit, WorkManager, AdMob, Play Billing 8.0.0, PairIP.
- Konfigurasi manifest: `android:allowBackup="false"`, `android:usesCleartextTraffic="true"`, aplikasi memakai `com.pairip.application.Application`, AdMob app ID tertanam, metadata `google_maps_key`, deep link `https://touringgoapp.com/join/`, `MusicPlayerService` dan `ShareMapsActivity` berstatus exported. Tidak ditemukan atribut `debuggable` pada manifest yang diekstrak.

## 5. Permukaan konsep TouringGo

- Akun dan sosial: profil, pengguna, blokir/unblokir, lapor, pertemanan, follow/unfollow, notifikasi, leaderboard.
- Garasi dan identitas: kendaraan motor, model 3D, avatar base, tema perjalanan, stiker, badge jarak, badge touring, badge kecepatan, badge pertemanan.
- Peta dan rute: MapLibre dengan style Google, hybrid, terrain, satellite, dan Strava, rute mentah lewat endpoint IP, cuaca Open-Meteo, pencarian tempat.
- Perjalanan: sesi cycling, riwayat, poin, replay, album, foto, media, poster dan video ekspor dengan iklan atau tanpa iklan.
- Konvoi dan komunikasi: undangan kode 6 digit, touring bersama, posisi langsung, chat, voice room dan PTT dengan pesan reconnect.
- Keselamatan: peringatan bahaya jalan dan pitstop terdekat.
- Hiburan dan produktivitas: pemutar musik lokal, screen record, sponsor, iklan feed.
- Monetisasi: iklan, koin, langganan, redeem, aset eksklusif, sumber instalasi, rating aplikasi, verifikasi billing Google.
- Lokalisasi: string Bahasa Indonesia, Melayu, Inggris, dan Filipino.

## 6. Pemetaan ke RiderJourney

- Akun, profil, kendaraan: sudah sejajar. Backend `users`, `vehicles`, `auth`; Android `AuthScreen`, `ProfileScreen`, `GarageScreen`. Plate dienkripsi AES-256-GCM. Konsep cocok.
- Peta, tempat, rute: sejajar pada level kategori. Android `RouteScreen` dan backend `routes`/`places` sudah ada, tetapi provider produksi masih terkunci O-02. Ini blocker nyata, bukan kekurangan konsep.
- Trip dan riwayat: sejajar. Backend `trips` dan `replay`, Android `TripsScreen` dan `TripViewModel` sudah ada. Detail peta per trip dan uji process death belum tuntas.
- Konvoi dan posisi langsung: sejajar. Backend `convoys` dan `realtime`, Android `ConvoyScreen` dan `ChatScreen`. Perbedaan disengaja: RiderJourney memakai kode Crockford Base32 10 karakter dengan HMAC, TouringGo memakai kode 6 digit. Tidak ada alasan teknis untuk menurunkan entropi demi meniru format.
- Voice dan PTT: konsep ada di backend `voice`, tetapi tidak ada klien Android. Ini gap terbesar kedua setelah provider peta.
- Keselamatan: sejajar. Backend `hazards` dengan TTL dan konfirmasi, Android `HazardScreen` sudah ada. TouringGo menambah frase pitstop terdekat, yang bisa dijadikan pengelompokan UI tanpa menyalin teks atau aset.
- Komunitas, feed, post, album: backend `communities`, `social`, `posts`, `albums` sudah ada, Android belum memakainya. Admin memiliki `ModerationSection`, `ReportsSection`, dan `MediaModerationPanel`. Ini gap klien, bukan gap arsitektur.
- Poster, video, rewards, redeem: backend `posters`, `rewards`, `redeem`, `replay` ada. Android belum mengekspos. Monetisasi RiderJourney sengaja `BILLING_ENABLED=false`. TouringGo mengaitkan ekspor dengan iklan dan koin; jangan diadopsi sebelum keputusan harga dan kebijakan.
- Musik, screen record, 3D garage, i18n: tidak ada di RiderJourney. Ini diferensiator TouringGo, tetapi prioritas rendah sampai alur inti stabil.
- Admin: RiderJourney memiliki sembilan komponen section, tetapi halaman yang terlihat hanya `/` dan `/login`. Perlu verifikasi routing sebelum mengklaim cakupan admin penuh.

## 7. Keputusan penyelarasan yang disarankan

- P0, konsep inti: pertahankan definisi RiderJourney sebagai satu aplikasi untuk rute, konvoi, posisi langsung, pencatatan perjalanan, dan bahaya jalan. Ini sudah sesuai TouringGo dan PRD 0.
- P0, batas identitas: jangan salin logo, ikon, stiker, model 3D, theme perjalanan, style peta, endpoint privat, app ID AdMob, atau struktur deep link TouringGo. Kesamaan yang dituju adalah kategori masalah dan cakupan kapabilitas, sesuai PRD 0.
- P0, blocker: selesaikan O-02 provider peta dan D-036 kematian proses foreground service lokasi sebelum beta. Keduanya menghalangi janji konsep touring yang aman.
- P1, largest visible gap: sambungkan Android ke modul backend yang sudah ada, terutama voice, social/feed, komunitas, album, dan notifikasi. Ini lebih murah daripada menambah modul backend baru.
- P1, UX undangan: pertahankan kode 10 karakter milik RiderJourney. Jika ingin menyerupai mental model TouringGo, tambahkan tautan undangan bermerek sendiri, bukan kode 6 digit.
- P2, cuaca: tambahkan cuaca rute memakai provider yang dipilih sendiri setelah O-02. Open-Meteo adalah referensi konsep, bukan keharusan implementasi.
- P2, monetisasi: biarkan iklan, koin, dan langganan mati sampai ada keputusan bisnis dan kebijakan privasi. Jangan meniru PairIP, Ad Services, atau endpoint billing pihak ketiga.
- P3, diferensiator: 3D garage, music player, screen record, poster/video ekspor, dan empat bahasa hanya setelah alur inti teruji di perangkat.

## 8. Temuan keamanan dan privasi

- Tanda tangan v2/v3 cocok dengan sertifikat Play dan tidak ada tanda `debuggable` pada manifest. Ini bukan bukti absence total, hanya hasil inspeksi statis.
- `usesCleartextTraffic=true` dan endpoint IP HTTP adalah risiko yang teramati pada referensi. Jangan ditiru.
- Izin referensi mencakup background location, microphone, kamera, media projection, dan sejumlah foreground service type. RiderJourney sudah memilih izin bertahap di `docs/ANDROID_PERMISSIONS.md`, termasuk penjelasan penolakan. Pendekatan RiderJourney lebih baik untuk produkti.
- PairIP dan Ad Services menunjukkan perlindungan lisensi dan pelacakan iklan. Keduanya bukan kebutuhan konsep touring dan tidak boleh disalin.
- Tidak ada pengujian dynamic, jadi tidak ada klaim tentang enkripsi trafik aktual, perilaku server, atau alur pembayaran.

## 9. Keterbatasan

- APK tidak dijalankan. Tidak ada tangkapan jaringan, tidak ada pengujian layar, tidak ada verifikasi harga, kapasitas paket, atau alur pembayaran.
- Aplikasi diobfuskasi R8. Analisis berasal dari manifest, resource, dan string DEX. Nama kelas internal tidak dapat dipakai sebagai bukti logika.
- String endpoint bisa berasal dari kode mati atau konfigurasi lama. Keberadaan string tidak membuktikan endpoint aktif.
- Tidak ada dekompilasi method body, jadi alur bisnis seperti perhitungan poin atau aturan undangan tidak diverifikasi.
- Perbandingan dengan RiderJourney memakai dokumentasi dan struktur source pada 4 Desember 2026. Status implementasi dapat berubah setelah commit baru.
- Semua angka kapasitas, harga, dan klaim komersial tetap tidak diverifikasi.

## 10. Path bukti

- `docs/evidence/touringgo-alignment/artifacts.sha256.txt`
- `docs/evidence/touringgo-alignment/touringgo-2.1.1-package.evidence.json`
- `docs/evidence/touringgo-alignment/touringgo-2.1.1-signature.evidence.json`
- `docs/evidence/touringgo-alignment/touringgo-2.1.1-manifest.xml`
- `docs/evidence/touringgo-alignment/touringgo-2.1.1-endpoint-strings.txt`
- `docs/evidence/touringgo-alignment/touringgo-2.1.1-feature-strings.txt`
- `docs/evidence/touringgo-alignment/touringgo-2.1.1-assets.txt`
- `docs/evidence/touringgo-alignment/version-delta-endpoints.txt`
- `docs/evidence/touringgo-alignment/touringgo-2.0.2-package.evidence.json`
- `docs/evidence/touringgo-alignment/touringgo-2.0.2-signature.evidence.json`
- `PRD_RiderJourney.md` bagian 0 dan 5
- `docs/REQUIREMENTS_MATRIX.md` bagian 7, 8, 9
- `docs/ROADMAP.md` bagian 1 dan 2
- `docs/PRODUCTION_READINESS.md`
- `docs/ANDROID_PERMISSIONS.md`
- `android/app/src/main/java/id/riderjourney/app/ui/`
- `backend/src/`

Pertanyaan lanjutan: setuju saya lanjut ke slice Android voice room dengan backend `voice` yang sudah ada, atau ke keputusan O-02 provider peta dulu?
