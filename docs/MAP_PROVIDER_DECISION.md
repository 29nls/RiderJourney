# O-02 — Provider Peta RiderJourney

Status: **Direkomendasikan untuk pilot, blockir produksi sampai lisensi storage routing diklarifikasi dan API key tersedia**. Bukan klaim produksi aktif.

## Keputusan

- Renderer tetap **MapLibre Native** (D-007).
- Provider utama: **Stadia Maps Starter** untuk basemap vektor, geocoding/autocomplete, dan routing.
- Profil routing: `motor_scooter` (Valhalla), bukan `auto`. Ini jalur yang paling dekat dengan aturan PRD tentang rute motor.
- `routes_service` menyimpan geometry hasil routing ke DB. Sebelum produksi, dapatkan konfirmasi tertulis dari Stadia bahwa penyimpanan satu rute per convoy diizinkan; Terms of Service hanya melarang derivative database, tetapi dokumentasi storage routing tidak sejelas geocoding. Jangan menganggap ini selesai.
- Fallback adapter yang sudah ada tetap dipertahankan: `ROUTING_PROVIDER=osrm` + `GEOCODING_PROVIDER=photon` untuk provider OSRM/Photon-compatible. Fallback ini belum diuji terhadap layanan live.
- Hasil geocoding Stadia hanya dipakai sementara. Penyimpanan permanen hasil geocoding (mis. favorit) mensyaratkan paket `Standard` atau lebih tinggi; jangan simpan `providerRef`/koordinat hasil geocoding ke DB pada `Starter`.
- Cuaca **tidak** ikut keputusan ini. Open-Meteo menyatakan `API Standard` memerlukan langganan komersial; harga tidak berhasil diekstrak dari halaman statis, jadi tidak ada angka yang dikarang.

## Alasan

| Kebutuhan | Bukti |
|---|---|
| MapLibre Native | Stadia menyediakan style MapLibre dan mendukung `?api_key=***` pada URL stylesheet untuk aplikasi mobile. |
| Rute motor | Stadia Routing mendukung costing `motor_scooter`, termasuk preferensi bukit untuk scooter. `auto` tidak memenuhi aturan PRD. |
| Satu kredensial | Tile + geocoding + routing memakai satu API key. Adapter backend sudah dibuat di balik `ROUTING_PROVIDER`/`GEOCODING_PROVIDER`. |
| Lisensi komersial | Free plan Stadia `$0` tidak memperbolehkan penggunaan komersial. Starter `$20/month` memperbolehkan komersial dan menyertakan 1.000.000 credits. |
| Biaya terukur | `+1000 additional credits` harga `$0.03`. Credit schedule pada halaman pricing: vector tile `1 credit/tile`, autocomplete v2 `1 credit/request`, forward geocoding `20 credits/request`, standard routing `20 credits/request`, traffic-influenced `+60 credits/request/element`. |
| Atribusi jelas | `© Stadia Maps © OpenMapTiles © OpenStreetMap` untuk style umum. Satellite menambah `© CNES, Distribution Airbus DS, © Airbus DS, © PlanetObserver (Contains Copernicus Data)`. |
| Pembatasan penting | `Starter` tidak mengizinkan penyimpanan permanen hasil geocoding; `Standard` mengizinkan. ToS melarang proxying/caching server-side dan derivative database. |

## Konfigurasi

Jangan commit nilai asli. Semua nilai di bawah placeholder.

```dotenv
ROUTING_PROVIDER=stadia
ROUTING_API_KEY=***
ROUTING_BASE_URL=https://api.stadiamaps.com

GEOCODING_PROVIDER=stadia
GEOCODING_API_KEY=***
GEOCODING_BASE_URL=https://api.stadiamaps.com

RJ_MAP_STYLE_URL=https://tiles.stadiamaps.com/styles/alidade_smooth.json?api_key=***
RJ_MAP_ATTRIBUTION=© Stadia Maps © OpenMapTiles © OpenStreetMap
```

`ROUTING_BASE_URL`/`GEOCODING_BASE_URL` boleh `https://api-eu.stadiamaps.com` bila traffic ingin tetap di EU. Tanpa `*_API_KEY`, factory memilih provider unconfigured dan API tetap mengembalikan `503 PROVIDER_NOT_CONFIGURED`; tidak ada ETA/rute palsu.

Kunci di `RJ_MAP_STYLE_URL` terlihat pada biner Android. Pola ini didokumentasikan Stadia untuk tile seluler, tetapi wajib dipasang lewat environment build secret, diputar berkala, dan dipantau pemakaiannya. Jangan simpan kunci di repo, screenshot, atau log.

## Model biaya

Rumus per bulan:

```text
credits ≈ tile_requests
        + 1 × autocomplete_requests
        + 20 × forward_geocode_requests
        + 20 × routing_requests
        + 60 × traffic_request_elements

bill ≈ $20 + max(0, credits - 1,000,000) × $0.03 / 1,000
```

Tile vektor mendominasi. Jumlah tile per session bergantung zoom dan viewport; belum diukur pada aplikasi ini. Sebelum beta, ukur tile/session dari MapLibre lalu hitung ulang. Jangan mengklaim SLA: angka SLA tidak ditemukan pada halaman pricing publik yang diambil.

## Alternatif yang ditolak

- **MapTiler Flex** — `$30/month`, 25k sessions, 3k search sessions, 500k API requests; overage `$2.50/1k sessions`, `$2.50/1k search`, `$0.15/1k API requests` (belum termasuk pajak). Free `$0` hanya untuk non-komersial. Tidak ada bukti profil costing motor dari dokumentasi yang dibaca, sehingga butuh routing provider kedua. Biaya lebih tinggi untuk cakupan yang lebih sempit.
- **Protomaps** — kalkulator publik memberi `$11.45/month` pada default 625.000 tile requests, 1000 tile/session, 1000 GB bandwidth, 110 GB storage. Tidak menyediakan geocoding/routing; butuh pipeline PMTiles dan operasi CDN tambahan. Cocok untuk optimasi biaya later, bukan blocker ini.

## Implementasi terkait

- `backend/src/providers/stadia-routing.provider.ts` — POST `/route/v1`, `costing=motor_scooter`, dekode polyline6, hasil `provider=stadia-motor-scooter`.
- `backend/src/providers/stadia-geocoding.provider.ts` — GET `/geocoding/v2/autocomplete`, `text`, `size`, `lang=id`.
- `backend/src/routes/routes.module.ts`, `backend/src/places/places.module.ts` — memilih adapter Stadia hanya bila `*_PROVIDER=stadia` dan `*_API_KEY` tersedia.
- `backend/src/test/stadia.provider.test.ts` — 3 test offline.
- Setelah koreksi endpoint geocoding, target test masih `3/3 pass`.

## Verifikasi

- `npm test` di `backend/`: `tests 121`, `pass 97`, `fail 0`, `skipped 24` (integration Postgres/PostGIS tidak dijalankan).
- Tidak ada request live ke Stadia; tidak ada API key asli; tidak ada pembelian akun.
- Endpoint `/geocoding/v2` awalnya salah; sudah diperbaiki ke `/geocoding/v2/autocomplete` sesuai dokumentasi resmi.
- Atribusi, tampilan peta, dan ETA belum diverifikasi di emulator/perangkat.

## Sumber

Diambil 2026-12-05:

- https://stadiamaps.com/pricing/
- https://docs.stadiamaps.com/routing/standard-routing/
- https://docs.stadiamaps.com/authentication/
- https://docs.stadiamaps.com/map-styles/alidade-smooth/
- https://docs.stadiamaps.com/attribution/
- https://www.maptiler.com/cloud/pricing/
- https://docs.protomaps.com/deploy/cost
- https://docs.stadiamaps.com/geocoding-search-autocomplete/autocomplete/
- https://stadiamaps.com/terms-of-service/
- https://open-meteo.com/en/pricing
