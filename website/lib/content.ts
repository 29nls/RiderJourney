export const modules = [
  {
    id: 'rute',
    title: 'Rute dan titik singgah',
    text: 'Siapkan titik awal, tujuan, dan singgah seperti SPBU, bengkel, atau tempat makan sebelum berangkat. Rute yang sama dipakai untuk navigasi dan catatan perjalanan.',
  },
  {
    id: 'konvoi',
    title: 'Konvoi dan posisi langsung',
    text: 'Buat konvoi lewat undangan atau kode gabung. Posisi anggota terlihat real-time selama sesi aktif dan berhenti dibagikan saat sesi selesai.',
  },
  {
    id: 'chat',
    title: 'Chat konvoi',
    text: 'Chat berjalan di dalam sesi konvoi, terpisah dari aplikasi pesan lain. Riwayat konvoi tetap bisa dibuka setelah perjalanan selesai.',
  },
  {
    id: 'bahaya',
    title: 'Laporan bahaya jalan',
    text: 'Laporkan jalan rusak, kecelakaan, kemacetan, razia, atau cuaca ekstrem dengan koordinat dan foto opsional. Laporan punya masa berlaku dan bisa dikonfirmasi rider lain.',
  },
  {
    id: 'garasi',
    title: 'Garasi kendaraan',
    text: 'Catat motor dan riwayat perawatannya dalam profil rider. Data kendaraan terikat pada akun pemiliknya.',
  },
  {
    id: 'komunitas',
    title: 'Komunitas dan agenda',
    text: 'Komunitas bisa publik atau privat, dengan owner, admin, moderator, dan member. Agenda touring, channel, dan album hanya terbuka untuk member yang berhak.',
  },
] as const;

export const routeSteps = [
  {
    title: 'Susun rute',
    text: 'Tentukan titik kumpul, tujuan, dan titik singgah. Rute dibagikan ke anggota konvoi sebelum hari keberangkatan.',
  },
  {
    title: 'Mulai sesi konvoi',
    text: 'Penyelenggara membuka sesi dan membagikan kode gabung. Anggota bergabung dari aplikasi Android.',
  },
  {
    title: 'Berangkat bersama',
    text: 'Posisi anggota, chat, dan laporan bahaya berjalan dalam satu sesi. Perjalanan tercatat otomatis untuk riwayat dan poster.',
  },
] as const;

export const safetyFacts = [
  'Lokasi anggota hanya dibagikan selama sesi konvoi aktif.',
  'Laporan bahaya kedaluwarsa mengikuti TTL, dan konfirmasi antar rider menaikkan reputasinya.',
  'Komunitas privat memerlukan persetujuan pengurus. Website publik tidak membuka data member privat.',
  'Kontak darurat disimpan privat dan tidak dapat dilihat komunitas.',
  'SOS mengirim lokasi dan pesan kepada kontak pilihan, bukan layanan darurat resmi.',
] as const;

export const privacyParagraphs = [
  'RiderJourney adalah aplikasi pendamping touring motor. Halaman website ini bersifat informatif dan tidak menyediakan pendaftaran akun. Pendaftaran dan penggunaan layanan dilakukan di aplikasi Android.',
  'Data akun, profil, kendaraan, rute, dan perjalanan diproses untuk menjalankan layanan aplikasi. Lokasi real-time hanya dibagikan selama sesi konvoi yang aktif, sesuai kontrol pengguna di aplikasi.',
  'Media yang diunggah memakai bucket privat dengan tautan bertanda waktu. Media yang masih dipakai posting, album, trip, atau komunitas tidak dapat dihapus sampai referensinya dilepas.',
  'Konten komunitas privat tidak dibuka lewat website publik. Owner komunitas dapat memilih konten mana yang boleh tampil sebagai halaman publik di fase website komunitas.',
] as const;

export const termsParagraphs = [
  'RiderJourney adalah aplikasi touring dalam pengembangan. Fitur, ketersediaan, dan nama produk dapat berubah sebelum rilis publik.',
  'Pengguna bertanggung jawab atas keselamatan berkendara sendiri. Informasi rute, bahaya jalan, dan posisi anggota bersifat bantuan koordinasi dan bukan pengganti penilaian pengendara.',
  'Laporan bahaya dari pengguna dapat kedaluwarsa atau memerlukan konfirmasi rider lain. Jangan mengandalkan satu laporan sebagai jaminan kondisi jalan.',
  'Fungsi berbayar dan paket langganan tetap nonaktif secara default sampai checklist kesiapan produksi terpenuhi. Halaman ini tidak menjual paket apa pun.',
] as const;
