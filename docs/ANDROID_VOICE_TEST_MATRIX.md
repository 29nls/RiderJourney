# ANDROID VOICE — MANUAL TEST MATRIX (D-053)

Status: **semua NOT RUN**. Lingkungan ini tidak punya perangkat/emulator, JDK, atau Android SDK; tidak ada item di bawah yang dieksekusi. Isi "Hasil" hanya setelah dijalankan di perangkat nyata (bukan emulator) dengan dua akun di satu konvoi.

| # | Skenario | Langkah | Diharapkan | Hasil |
|---|---|---|---|---|
| 1 | Join voice dari UI foreground | Buka konvoi, tekan Gabung voice, izinkan mikrofon | FGS microphone aktif; notifikasi "Voice konvoi"; mic senyap sampai PTT/open-mic | NOT RUN |
| 2 | Tolak izin mikrofon | Tolak RECORD_AUDIO | Tidak ada FGS; pesan rationale; tidak crash | NOT RUN |
| 3 | PTT | Tahan tombol bicara, lepas | Mic hanya aktif saat ditahan; indikator transmit sesuai | NOT RUN |
| 4 | Open-mic (VAD) | Pilih mode open-mic | Mic aktif; suara terkirim tanpa menahan tombol; VAD meredam diam | NOT RUN |
| 5 | Mute/unmute | Tekan mute, lalu unmute | Mic benar-benar mati/nyala; notifikasi berubah | NOT RUN |
| 6 | Aksi notifikasi mute | Tekan Mute di notifikasi | Mic mati; status konsisten di UI | NOT RUN |
| 7 | Aksi notifikasi keluar | Tekan Keluar di notifikasi | Sesi berakhir; FGS berhenti; token di-revoke (server leave) | NOT RUN |
| 8 | Layar mati | Kunci layar saat voice aktif | Voice tetap jalan; FGS bertahan; tidak ada pembukaan mic liar | NOT RUN |
| 9 | App di background | Tekan Home | Voice tetap jalan; auto-reconnect tetap bekerja | NOT RUN |
| 10 | Koneksi Bluetooth | Sambungkan headset BT saat voice aktif | Audio pindah ke BT; butuh BLUETOOTH_CONNECT; tanpa izin → speaker | NOT RUN |
| 11 | Putus Bluetooth | Matikan headset BT | Audio kembali ke speaker/earpiece; tidak crash | NOT RUN |
| 12 | Panggilan masuk | Terima panggilan telepon | Audio voice ter-fokus/duck; kembali normal setelah panggilan | NOT RUN |
| 13 | Jaringan lemah | Throttle/putus-jaringan berkala | Auto-reconnect + refresh token; status reconnecting; tidak menggandakan peserta | NOT RUN |
| 14 | Token kedaluwarsa | Tunggu > TTL token | Refresh token otomatis; sesi tetap; tidak ada gap audio panjang | NOT RUN |
| 15 | Kick saat voice aktif | Leader mengeluarkan anggota | Anggota auto-leave; FGS berhenti; mic mati | NOT RUN |
| 16 | Konvoi berakhir | Leader menyelesaikan konvoi | Semua auto-leave; FGS berhenti | NOT RUN |
| 17 | Start FGS dari background | Coba mulai voice tanpa UI terlihat | Ditolak OS; `start()` false; tidak crash | NOT RUN |
| 18 | Izin notifikasi ditolak (API 33+) | Tolak POST_NOTIFICATIONS | Voice tetap jalan; notifikasi tidak tampil; tidak crash | NOT RUN |
| 19 | Doze/standby | Biarkan perangkat diam lama | Voice bertahan selama mungkin; status jujur bila terputus | NOT RUN |
| 20 | OEM background-kill | Uji di perangkat MIUI/EMUI/ColorOS | Panduan pengecualian baterai membantu; tidak ada klaim berlebih | NOT RUN |

Semua perangkat-uji memerlukan dua akun, backend nyata, dan LiveKit (self-host dev). Tidak ada hasil yang boleh diklaim dari CI.
