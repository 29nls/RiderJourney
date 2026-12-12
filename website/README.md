# RiderJourney Website

Website publik RiderJourney: halaman produk statis Next.js 16 (App Router), React 19, TypeScript. Tanpa backend, tanpa akun, tanpa analitik pihak ketiga.

Port lokal: 3003 (backend 3001 di host production, admin 3001 di lokal tidak berkaitan).

## Menjalankan

```bash
cd website
npm ci
npm run build
npm run start   # http://127.0.0.1:3003
```

## Produksi (Docker)

Stack mengikuti `ops/docker-compose.prod.yml` (service `website`, bind `127.0.0.1:3003`, Caddy/nginx host di depan untuk TLS):

```bash
cd ops
cp .env.production.example ../.env.production   # isi juga NEXT_PUBLIC_SITE_URL bila domain final ada
docker compose -f docker-compose.prod.yml build website
docker compose -f docker-compose.prod.yml up -d website
```

- `website/Dockerfile`: multi-stage, output `standalone`, user non-root, healthcheck `GET /`.
- `NEXT_PUBLIC_SITE_URL`: domain HTTPS final. Kosong = sitemap kosong dan tanpa canonical absolut (tidak ada domain palsu). Isi hanya setelah domain final ditetapkan.
- Reverse proxy: blok Caddy ada di `ops/Caddyfile` (`$WEBSITE_DOMAIN`). Blok nginx belum ditulis ke `ops/nginx/riderjourney.conf` karena direktori itu milik root; salin pola blok backend di file yang sama dan ganti upstream ke `127.0.0.1:3003` + domain final saat deploy.

## Struktur

Arah visual saat ini: nocturnal editorial terinspirasi pola situs gelap premium (latar `#121212`, panel `#1d1d1d`, serif display uppercase, aksen merah hanya untuk fill besar). Artefak pusat adalah SVG rute RiderJourney buatan repo, loader memakai CSS-only dan mati di `prefers-reduced-motion`, gerbang masuk berupa `<details>` native. Tidak ada aset, font, atau teks situs referensi yang disalin.

- `app/page.tsx`: beranda produk (hero, cara konvoi, modul, keselamatan, status aplikasi)
- `app/kesiapan/page.tsx`: status kesiapan production (jujur: domain/legal/Android BLOCKED)
- `app/privasi/page.tsx`, `app/syarat/page.tsx`: ringkasan privasi dan syarat (label ringkasan, teks legal final menyusul)
- `app/robots.ts`, `app/sitemap.ts`, `app/not-found.tsx`, `public/favicon.svg`
- `components/site.tsx`: header, footer, skip link
- `lib/content.ts`: teks modul, langkah, fakta keselamatan, paragraf legal

## Batasan sekarang

- Domain final, teks legal final, dan build Android publik belum tersedia. Website tidak memasang tautan unduhan dan tidak membuka data member privat (CMT-07, PRD §5.8).
- CSP masih memakai `'unsafe-inline'` untuk script (pola yang sama dengan admin); hardening nonce menyusul.
- Fitur kontak darurat dan SOS (SAF-06/07) belum tersedia; jangan mengandalkan RiderJourney untuk bantuan darurat.
