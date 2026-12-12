# Audit Bug Website — 12 Desember 2026

Metode: baca penuh `website/app|components|lib` (670 baris TS/TSX + 785
baris CSS), `next build` + typecheck, probe HTTP production lokal,
audit DOM via browser (heading order, id duplikat, overflow, error
konsol). Temuan yang sudah dibuktikan bukan bug tidak dicatat di sini.

## Bug yang diperbaiki sesi ini

### 1. Label gerbang masuk salah saat panel terbuka
`app/globals.css` menambahkan `::before { content: "Tutup _ " }` pada
span yang isinya literal "Buka", sehingga saat terbuka teks tampil
"Tutup _ Buka". Fix: dua span berkebalikan (`entryGateHintClosed` /
`entryGateHintOpen`) yang diganti display-nya oleh state `[open]`.
Verifikasi browser: tertutup hanya "Buka", terbuka hanya "Tutup _".

### 2. Headline gerbang menjadi `h2` sebelum `h1` halaman
`.entryGateHeading` dirender sebagai `<h2>` di atas hero `<h1>`,
melanggar urutan heading untuk screen reader. Fix: turunkan ke `<p>`
dan pindahkan font display/weight dari rule `h1,h2,h3` ke kelas
(`globals.css` sempat mengandalkan rule heading itu; tanpa fix
tampilan akan berubah menjadi sans). Urutan heading sekarang
h1 → h2 → h3 benar.

### 3. `.env.example` salah soal env var
Isinya "No env vars are read by the app yet", padahal
`NEXT_PUBLIC_SITE_URL` dibaca `app/sitemap.ts`. Diperbaiki: variabel
tersebut didokumentasikan dan ditegaskan di-inline saat **build**
time (men-set saat `next start`/runtime tidak berpengaruh — sudah
terbukti langsung: sitemap tetap kosong saat env di-set di runtime).

### 4. README menyebut port backend/admin yang tidak akurat
"Port lokal: 3003 (backend 3000, admin 3001)" — backend production
di host ter-bind 3001 (`APP_PORT`), admin tidak ada di compose
production sama sekali. Diperbaiki teksnya.

### 5. Artefak build basi dibersihkan
`.next` lama (termasuk dari perubahan kode sebelum audit) dihapus
dan dibangun ulang dari source yang sudah difix. `node_modules`
(369 MB) **tidak** dihapus: dibutuhkan dev/build dan tidak ada
salinan install kedua.

## Yang diperiksa dan bersih (bukan bug)

- **Judul halaman**: `/privasi` dan `/syarat` memakai string
  `"… | RiderJourney"` sementara layout punya template sama —
  curiga dobel, tapi probe langsung membuktikan output tidak
  dobel (template tidak diterapkan dua kali).
- **Loader overlay**: `position:fixed; inset:0; z-index:200` tapi
  `pointer-events:none`, animasi `loaderOut` selesai 1.85 dtk dan
  `display:none` pada `prefers-reduced-motion`. Tidak memblokir
  klik.
- **CSP/headers** (`next.config.ts`): `script-src 'unsafe-inline'`
  memang perlu untuk payload RSC inline Next; daftar header
  lengkap terpasang di probe live. `'unsafe-inline'` sudah
  diakui terbuka di halaman `/kesiapan` — hardening nonce
  adalah pekerjaan terjadwal eksplisit, bukan bug tersembunyi.
- **404**: status benar, konten not-found benar; judulnya
  memakai judul default situs (export `metadata` dari
  `not-found.tsx` tidak didukung App Router).
- **robots.txt/sitemap.xml**: benar saat domain belum ada;
  sitemap terisi bila `NEXT_PUBLIC_SITE_URL` diset saat **build**.
  Batas: `robots.txt` belum mencantumkan directive `Sitemap:` —
  catat sebagai perbaikan SEO kecil saat domain final ada.
- **Konsol browser**: 0 error, 0 hydration warning.
- **id duplikat**: tidak ada. **Link kosong**: tidak ada.
  **Overflow horizontal**: tidak ada.
- **Dockerfile/compose**: standalone, non-root, healthcheck node
  fetch, `read_only + tmpfs /tmp` — cukup untuk situs statis
  ini (tidak ada image optimization/ISR yang menulis cache).
- **Token checker**: `scripts/check-santioni-tokens.py` PASS.
