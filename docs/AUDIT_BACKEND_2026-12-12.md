# Audit Bug Backend — 12 Desember 2026

Metode: baca kode `backend/src` (163 file, ~23k baris), typecheck, npm
audit, log production runtime, test suite penuh, probe endpoint live.
Hanya temuan berbasis bukti yang dicatat. Fitur billing sengaja
unmounted saat `BILLING_ENABLED=false` (D-044) bukan bug.

## Yang diperbaiki sesi ini

1. **Postgres pool tidak pernah ditutup saat shutdown.**
   `PgDatabase.close()` ada (`db/database.ts`) tapi tidak ada pemanggil:
   `CoreModule` tidak punya hook, dan `app.close()` di `main.ts` tidak
   menutup pool. Dampak: koneksi menggantung sampai proses mati paksa;
   pada restart beruntun di host yang sama bisa menumpuk koneksi idle.
   Fix: `DatabaseShutdownHook implements OnApplicationShutdown` di
   `core.module.ts` memanggil `db.close()`.

2. **Build artefak tak terpakai dihapus.**
   `backend/dist.root-stale/` (2.7 MB, root-owned, 29 Nov 2026) lebih
   tua dari source (8 Des) dan image yang jalan (`riderjourney-backend`
   8 Des). Tidak ada proses/script yang memakainya. Dihapus. Salinan
   test scratch di `~/.hermes/cache/scratch/rj-backend` (177 MB) dan
   salinan drill `seaweed` juga dihapus. `website/.next` (82 MB)
   **tidak** dihapus: website jalan dari build lokal itu
   (`next start` port 3000, bukan compose standalone).

## Temuan terbuka (belum diperbaiki)

3. **[Sedang] Swagger UI + `/docs-json` terbuka tanpa auth di production.**
   `main.ts:24-25` memasang `SwaggerModule.setup('docs', ...)`
   tanpa syarat env; probe live: `GET /docs` → 200,
   `GET /docs-json` → 200 dengan 126 path termasuk route auth.
   Backend hanya bind `127.0.0.1:3001` di host, jadi paparannya
   lokal/jaringan-host, bukan internet langsung — tapi begitu Tunnel/
   reverse-proxy dipasang, permukaan API terrekspos tanpa autentikasi.
   Fix yang diusulkan: hanya pasang bila `NODE_ENV !== 'production'`
   atau di balik guard admin. Belum diterapkan: perlu keputusan
   operator soal apakah docs prod dibutuhkan.

4. **[Rendah] Test suite gagal 18/164 pada run pertama; akar bukan kode.**
   Semua kegagalan bermula dari `PLATE_ENCRYPTION_KEY must be 32 bytes
   base64` — key uji yang kupakai hanya 29 byte. Ini artefak env run,
   bukan regresi produk. Rerun subset yang gagal dengan key 32 byte
   benar adalah bukti penutupnya (lihat hasil rerun di sesi). Catatan
   sampingan: pesan error config sudah jelas dan fail-fast — itu baik.

5. **[Rendah] Username OIDC memakai `Math.random()` untuk suffix unik.**
   `auth/oidc-provisioning.service.ts:97` — hanya untuk retry saat
   username bentrok, bukan material keamanan. Tidak ada dampak
   eksploitasi yang teridentifikasi; diganti `crypto.randomUUID()`
   bila disentuh untuk konsistensi.

6. **[Info] `main.ts` tidak meneruskan sinyal shutdown ke worker sebelum
   `app.close()`.** Urutan saat ini: stop deletion worker → cleanup →
   scan worker → alert → `app.close()`. Benar. Yang kurang hanya pool
   DB (butir 1). Redis store dan realtime gateway sudah punya
   `onModuleDestroy`/`OnApplicationShutdown` sendiri.

## Yang diverifikasi bersih

- `npx tsc -p tsconfig.json --noEmit` exit 0; **0** `: any`, **0** `as any`
  di kode non-test.
- `npm audit --omit=dev`: 0 kerentanan.
- SQL: semua nilai lewat parameter `$n`; dua interpolasi
  (`${sets.join(', ')}` di users/vehicles) hanya kolom dari whitelist
  literal internal, bukan input klien.
- Worker timers (media deletion/scan/alert/cleanup, realtime
  stale/heartbeat): semua callback punya try/catch internal + guard
  `running`; tidak ada floating promise tak tertangani yang ditemukan.
- `ProblemFilter`: error non-HTTP selalu generik ke klien, detail +
  stack hanya ke log dengan redaksi.
- `configureApp`: `whitelist + forbidNonWhitelisted`, CORS default
  tertutup (`false` bila origins kosong), `enableShutdownHooks` aktif.
- Runtime production: 0 log `level":"error"` hari ini, restart count 0,
  `/health/ready` ok (PostGIS 3.4).
- `exposeDevTokens` default **false** di production (`env.ts:171`);
  env production tidak mengesetnya. Default `DATABASE_URL` di kode
  berisi password localhost — hanya fallback dev, production wajib
  set eksplisit dari env (terverifikasi ada di `.env.production`).
