# RiderJourney Website

Website publik RiderJourney. **Draft without direction**: belum ada `DESIGN.md`, palet mengikuti `admin/` (paper, ink, terakota) dan dial ENERGY 2 / RHYTHM 2 / MOTION 1. Halaman ini menjelaskan produk dari PRD dan README root, tanpa klaim pengguna, testimoni, atau harga.

Isi saat ini: beranda produk, `/privasi`, dan `/syarat`. Konten publik komunitas (CMT-07, prioritas P2 di PRD) belum dibuat karena butuh pilihan konten dari owner komunitas dan data publik nyata lewat API.

## Menjalankan

```bash
npm ci
npm run dev       # http://127.0.0.1:3002
npm run build
npm run typecheck
```

Port 3002 dipakai agar tidak bentrok dengan backend/admin di 3000 dan admin di 3001 (admin README menyebut 3001, root README admin default Next 3000).

## Struktur

- `app/`: layout, beranda, `/privasi`, `/syarat`
- `components/site.tsx`: header, footer, catatan status unduhan
- `lib/content.ts`: teks modul dari PRD §5; ubah teks di sini, bukan di JSX
- `next.config.ts`: header keamanan sama dengan `admin/`

## Batasan sekarang

- Tidak ada tautan unduhan publik. Aplikasi Android belum dirilis untuk umum.
- Tidak ada halaman komunitas publik. Butuh API konten publik dan persetujuan owner.
- Tidak ada analitik pihak ketiga.
