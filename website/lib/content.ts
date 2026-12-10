export const modules = [
  {
    id: 'rute',
    code: 'LOG_01 / RUTE',
    title: 'Rute dan titik singgah',
    text: 'Siapkan titik awal, tujuan, dan singgah seperti SPBU, bengkel, atau tempat makan sebelum berangkat. Rute yang sama dipakai untuk navigasi dan catatan perjalanan.',
  },
  {
    id: 'konvoi',
    code: 'LOG_02 / KONVOI',
    title: 'Konvoi dan posisi langsung',
    text: 'Buat konvoi lewat undangan atau kode gabung. Berbagi posisi bersifat opt-in per sesi: hanya anggota yang menyalakannya yang terlihat, dan hanya selama sesi aktif.',
  },
  {
    id: 'chat',
    code: 'LOG_03 / CHAT',
    title: 'Chat konvoi',
    text: 'Chat berjalan di dalam sesi konvoi, terpisah dari aplikasi pesan lain. Riwayat konvoi tetap bisa dibuka setelah perjalanan selesai.',
  },
  {
    id: 'bahaya',
    code: 'LOG_04 / BAHAYA',
    title: 'Laporan bahaya jalan',
    text: 'Laporkan jalan rusak, kecelakaan, kemacetan, razia, atau cuaca ekstrem dengan koordinat dan foto opsional. Laporan punya masa berlaku dan bisa dikonfirmasi rider lain.',
  },
  {
    id: 'garasi',
    code: 'LOG_05 / GARASI',
    title: 'Garasi kendaraan',
    text: 'Catat motor dan riwayat perawatannya dalam profil rider. Data kendaraan terikat pada akun pemiliknya, dan nomor polisi tersimpan terenkripsi.',
  },
  {
    id: 'komunitas',
    code: 'LOG_06 / KOMUNITAS',
    title: 'Komunitas dan agenda',
    text: 'Komunitas bisa publik atau privat, dengan owner, admin, moderator, dan member. Agenda touring, channel, dan album hanya terbuka untuk member yang berhak.',
  },
] as const;

export const hudTicks = [
  { label: 'TITIK KUMPUL', value: 'MULAI' },
  { label: 'SINGGAH 1', value: 'SPBU / BENGKEL' },
  { label: 'SINGGAH 2', value: 'ISTIRAHAT' },
  { label: 'TUJUAN', value: 'SELESAI' },
] as const;

export const statusLines = [
  { code: 'SYS / WEB', state: 'AKTIF', text: 'Website publik ini production-hardened: container standalone, security headers, robots, sitemap tanpa domain palsu, healthcheck.' },
  { code: 'SYS / API', state: 'MODE PRODUCTION', text: 'Backend sudah dijalankan dalam mode production dengan OIDC dan lulus drill backup/restore.' },
  { code: 'SYS / ANDROID', state: 'BELUM PUBLIK', text: 'Belum ada build publik dan belum ada tautan unduhan. Halaman ini berfungsi sebagai halaman produk, bukan halaman unduh.' },
  { code: 'SYS / DOMAIN', state: 'BLOCKED', text: 'Domain final belum ditetapkan. Sampai domain HTTPS final ada, canonical dan sitemap absolut sengaja kosong.' },
  { code: 'SYS / LEGAL', state: 'BLOCKED', text: 'Teks final Kebijakan Privasi dan Syarat Layanan belum disetujui legal. Halaman privasi dan syarat masih ringkasan.' },
] as const;

export const routeSteps = [
  {
    title: 'Susun rute',
    text: 'Tentukan titik kumpul, tujuan, dan titik singgah. Rute dibagikan ke anggota konvoi sebelum hari keberangkatan.',
  },
  {
    title: 'Mulai sesi konvoi',
    text: 'Penyelenggara membuka sesi dan membagikan kode gabung. Anggota bergabung dari aplikasi Android, lalu memilih menyalakan berbagi posisi atau tidak.',
  },
  {
    title: 'Berangkat bersama',
    text: 'Posisi anggota yang berbagi, chat, dan laporan bahaya berjalan dalam satu sesi. Perjalanan tercatat otomatis untuk riwayat dan poster.',
  },
] as const;

export const safetyFacts = [
  'Berbagi posisi bersifat opt-in per sesi konvoi dan berhenti saat sesi selesai atau anggota keluar.',
  'Laporan bahaya kedaluwarsa mengikuti TTL, dan konfirmasi antar rider menaikkan reputasinya.',
  'Komunitas privat memerlukan persetujuan pengurus. Website publik tidak membuka data member privat.',
  'Fitur kontak darurat dan SOS belum tersedia (SAF-06/07 di PRD): belum ada endpoint atau layar SOS. Jangan mengandalkan RiderJourney untuk memanggil bantuan darurat.',
  'Akun dapat meminta ekspor data dan penghapusan akun dari aplikasi, sesuai kontrol di aplikasi.',
] as const;

export const privacyParagraphs = [
  'RiderJourney adalah aplikasi pendamping touring motor. Halaman website ini bersifat informatif dan tidak menyediakan pendaftaran akun. Pendaftaran dan penggunaan layanan dilakukan di aplikasi Android.',
  'Data akun, profil, kendaraan, rute, dan perjalanan diproses untuk menjalankan layanan aplikasi. Lokasi real-time hanya dibagikan bila rider menyalakan berbagi posisi untuk satu sesi konvoi, dan berhenti saat sesi selesai atau rider keluar. Riwayat trip bersifat privat secara default.',
  'Nomor polisi disimpan terenkripsi. Media yang diunggah memakai penyimpanan privat: URL bertanda tangan berumur pendek diterbitkan hanya setelah pemeriksaan akses, tidak ada URL publik permanen, dan kredensial penyimpanan tidak pernah dikirim ke aplikasi. Media yang masih dipakai posting, album, trip, atau komunitas tidak dapat dihapus sampai referensinya dilepas.',
  'Konten komunitas privat tidak dibuka lewat website publik. Owner komunitas dapat memilih konten mana yang boleh tampil sebagai halaman publik di fase website komunitas.',
  'Pengguna dapat meminta ekspor data dan penghapusan akun dari aplikasi. Penghapusan memakai konfirmasi, masa tenggang, dan pencabutan sesi; catatan billing dan audit yang wajib disimpan dipertahankan dalam bentuk tersamar (pseudonim).',
  'Log permintaan tidak memuat isi pesan, koordinat, token, atau nomor telepon. Belum ada analitik pihak ketiga di website ini.',
] as const;

export const termsParagraphs = [
  'RiderJourney adalah aplikasi touring dalam pengembangan. Fitur, ketersediaan, dan nama produk dapat berubah sebelum rilis publik.',
  'Pengguna bertanggung jawab atas keselamatan berkendara sendiri. Informasi rute, bahaya jalan, dan posisi anggota bersifat bantuan koordinasi dan bukan pengganti penilaian pengendara.',
  'Laporan bahaya dari pengguna dapat kedaluwarsa atau memerlukan konfirmasi rider lain. Jangan mengandalkan satu laporan sebagai jaminan kondisi jalan.',
  'Fitur kontak darurat dan SOS belum tersedia. RiderJourney tidak menghubungi layanan darurat resmi.',
  'Fungsi berbayar dan paket langganan tetap nonaktif secara default sampai checklist kesiapan produksi terpenuhi. Halaman ini tidak menjual paket apa pun.',
] as const;
