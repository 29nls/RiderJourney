import Link from 'next/link';
import { AppDownload, SiteFooter, SiteHeader } from '@/components/site';
import { modules, routeSteps, safetyFacts } from '@/lib/content';

export default function HomePage() {
  return (
    <>
      <a className="skipLink" href="#main">
        Langsung ke isi utama
      </a>
      <SiteHeader />
      <main id="main">
        <section className="hero" aria-labelledby="hero-heading">
          <div className="wrap heroGrid">
            <div className="heroCopy">
              <h1 id="hero-heading">Touring tetap satu rombongan, dari titik kumpul sampai pulang.</h1>
              <p className="lede">
                RiderJourney menggabungkan rute dan titik singgah, posisi anggota konvoi, chat konvoi,
                dan laporan bahaya jalan dalam satu aplikasi Android. Perjalanan tercatat otomatis,
                lalu bisa dibuka lagi sebagai riwayat dan poster perjalanan.
              </p>
              <p className="heroActions">
                <a className="button primary" href="#cara-kerja">
                  Lihat cara konvoi bekerja
                </a>
                <a className="button" href="#modul">
                  Modul aplikasi
                </a>
              </p>
              <p className="heroNote">
                Aplikasi Android. Website ini tidak membuka data member privat, agenda internal, atau
                lokasi anggota di luar sesi konvoi yang aktif.
              </p>
            </div>
            <figure className="routeFigure">
              <svg
                viewBox="0 0 460 340"
                role="img"
                aria-labelledby="route-figure-title route-figure-desc"
                focusable="false"
              >
                <title id="route-figure-title">Ilustrasi rute touring berbentuk garis perjalanan</title>
                <desc id="route-figure-desc">
                  Garis rute dari titik mulai ke tujuan dengan empat titik singgah. Ilustrasi ini
                  menunjukkan bentuk alur perjalanan, bukan data lokasi rider nyata.
                </desc>
                <path
                  className="routeLine"
                  d="M38 278 C104 250 112 196 168 188 C224 180 224 128 282 118 C340 108 356 74 410 58"
                />
                <circle className="routeStop" cx="38" cy="278" r="9" />
                <circle className="routeStop" cx="168" cy="188" r="7" />
                <circle className="routeStop" cx="282" cy="118" r="7" />
                <circle className="routeStop" cx="410" cy="58" r="9" />
                <text className="routeLabel" x="30" y="306">Mulai</text>
                <text className="routeLabel" x="132" y="166">Singgah 1</text>
                <text className="routeLabel" x="250" y="96">Singgah 2</text>
                <text className="routeLabel" x="374" y="36">Tujuan</text>
              </svg>
              <figcaption>
                Rute dengan titik singgah yang disepakati sebelum berangkat. Posisi anggota hanya
                terlihat selama sesi konvoi aktif.
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="section" id="cara-kerja" aria-labelledby="cara-heading">
          <div className="wrap split">
            <div>
              <h2 id="cara-heading">Cara konvoi bekerja</h2>
              <p>
                Penyelenggara membuat konvoi dari rute yang sudah disiapkan, lalu membagikan undangan
                atau kode gabung. Selama sesi aktif, posisi anggota tampil di peta yang sama.
              </p>
              <p>
                Bila seorang rider tertinggal, titik terakhirnya tetap terlihat oleh rombongan,
                bila rider tersebut menyalakan berbagi posisi untuk sesi itu.
                Chat konvoi berjalan di sesi yang sama, tanpa rider membuka aplikasi pesan lain
                saat berkendara.
              </p>
            </div>
            <ol className="stepList">
              {routeSteps.map((step) => (
                <li key={step.title}>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section sectionDark" id="modul" aria-labelledby="modul-heading">
          <div className="wrap">
            <div className="sectionHead">
              <h2 id="modul-heading">Modul aplikasi</h2>
              <p>
                Enam modul inti dari PRD RiderJourney. Halaman ini hanya menjelaskan modulnya.
                Konten publik komunitas yang dipilih owner menyusul di fase website komunitas.
              </p>
            </div>
            <ul className="moduleList">
              {modules.map((item, index) => (
                <li key={item.id} className={index === 0 ? 'moduleLead' : undefined}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section" id="keamanan" aria-labelledby="keamanan-heading">
          <div className="wrap split">
            <div>
              <h2 id="keamanan-heading">Keselamatan dan privasi</h2>
              <p>
                Fitur keselamatan dasar tidak dikunci di balik langganan berbayar. Lokasi dibagikan
                selama sesi konvoi, dan laporan bahaya punya masa berlaku serta bisa dikonfirmasi
                ulang oleh rider lain.
              </p>
              <p>
                RiderJourney tidak mengklaim menghubungi layanan darurat resmi. Tombol SOS hanya
                mengirim lokasi dan pesan kepada kontak pilihan.
              </p>
            </div>
            <ul className="factList">
              {safetyFacts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section sectionPlain" id="unduh" aria-labelledby="unduh-heading">
          <div className="wrap narrow">
            <h2 id="unduh-heading">Status aplikasi</h2>
            <p>
              Backend sudah dijalankan dalam mode production dengan OIDC (Keycloak self-host) dan
              lulus drill backup/restore pada 10 Desember 2026. Aplikasi Android belum tersedia
              untuk umum: belum ada build publik dan belum ada tautan unduhan. Sampai build Android
              tersedia untuk umum, halaman ini berfungsi sebagai halaman produk publik, bukan
              halaman unduh.
            </p>
            <p>
              Progres teknis per fase dicatat di file laporan fase di root repository RiderJourney.
              Ringkasan status kesiapan production ada di <Link href="/kesiapan">halaman kesiapan</Link>.
            </p>
            <AppDownload />
            <p className="linksRow">
              <Link href="/privasi">Kebijakan privasi</Link>
              <Link href="/syarat">Syarat layanan</Link>
              <Link href="/kesiapan">Kesiapan production</Link>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
