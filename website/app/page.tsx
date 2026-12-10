import Link from 'next/link';
import { AppDownload, SiteFooter, SiteHeader } from '@/components/site';
import { modules, routeSteps, safetyFacts, hudTicks, statusLines } from '@/lib/content';

export default function HomePage() {
  return (
    <>
      <a className="skipLink" href="#main">
        Langsung ke isi utama
      </a>
      <SiteHeader />
      <main id="main">
        <section className="hero" aria-labelledby="hero-heading">
          <p className="heroWordmark" aria-hidden="true">
            RIDERJOURNEY
          </p>
          <div className="wrap heroCenter">
            <p className="hudStatus" aria-hidden="true">
              MEMETAKAN RUTE _ KONVOI _ SINGGAH
            </p>
            <figure className="routeStage">
              <svg
                viewBox="0 0 640 360"
                role="img"
                aria-labelledby="route-stage-title route-stage-desc"
                focusable="false"
              >
                <title id="route-stage-title">Ilustrasi rute touring berbentuk garis perjalanan</title>
                <desc id="route-stage-desc">
                  Garis rute dari titik kumpul ke tujuan dengan dua titik singgah, dibingkai lingkaran
                  HUD. Ilustrasi ini menunjukkan bentuk alur perjalanan, bukan data lokasi rider nyata.
                </desc>
                <circle className="hudRing hudRingOuter" cx="320" cy="180" r="158" />
                <circle className="hudRing hudRingDashed" cx="320" cy="180" r="132" />
                <circle className="hudRing hudRingInner" cx="320" cy="180" r="104" />
                <path
                  className="routeLine"
                  d="M118 262 C190 238 204 196 268 186 C332 176 332 128 402 116 C452 108 488 92 522 76"
                />
                <circle className="routeStop" cx="118" cy="262" r="11" />
                <circle className="routeStop" cx="268" cy="186" r="8" />
                <circle className="routeStop" cx="402" cy="116" r="8" />
                <circle className="routeStop" cx="522" cy="76" r="11" />
                <text className="routeLabel" x="92" y="296">MULAI</text>
                <text className="routeLabel" x="226" y="212">SINGGAH 1</text>
                <text className="routeLabel" x="362" y="142">SINGGAH 2</text>
                <text className="routeLabel" x="486" y="102">TUJUAN</text>
              </svg>
            </figure>
            <h1 id="hero-heading">Touring tetap satu rombongan, dari titik kumpul sampai pulang.</h1>
            <p className="lede">
              RiderJourney menggabungkan rute dan titik singgah, posisi anggota konvoi, chat konvoi,
              dan laporan bahaya jalan dalam satu aplikasi Android. Perjalanan tercatat otomatis,
              lalu bisa dibuka lagi sebagai riwayat dan poster perjalanan.
            </p>
            <div className="heroActions">
              <a className="button primary startButton" href="#cara-kerja">
                Mulai dari cara konvoi bekerja
              </a>
              <a className="button" href="#modul">
                Lihat modul aplikasi
              </a>
            </div>
            <p className="heroNote">
              Aplikasi Android. Website ini tidak membuka data member privat, agenda internal, atau
              lokasi anggota di luar sesi konvoi yang aktif.
            </p>
            <dl className="hudTicks" aria-label="Tahapan rute pada ilustrasi">
              {hudTicks.map((tick) => (
                <div key={tick.label}>
                  <dt>{tick.label}</dt>
                  <dd>{tick.value}</dd>
                </div>
              ))}
            </dl>
            <div className="segmentMeter" aria-hidden="true">
              {Array.from({ length: 24 }).map((_, i) => (
                <span key={i} className={i < 7 ? 'segOn' : undefined} />
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="cara-kerja" aria-labelledby="cara-heading">
          <p className="sectionCode" aria-hidden="true">
            SECTION 01/03 _ CARA KERJA
          </p>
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
              {routeSteps.map((step, index) => (
                <li key={step.title}>
                  <p className="logCode" aria-hidden="true">
                    LOG 0{index + 1}
                  </p>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section" id="modul" aria-labelledby="modul-heading">
          <p className="sectionCode" aria-hidden="true">
            SECTION 02/03 _ MODUL
          </p>
          <div className="wrap">
            <div className="sectionHead">
              <h2 id="modul-heading">Modul aplikasi</h2>
              <p>
                Enam modul inti dari PRD RiderJourney. Buka tiap panel untuk membaca fungsinya.
                Konten publik komunitas yang dipilih owner menyusul di fase website komunitas.
              </p>
            </div>
            <ul className="moduleList">
              {modules.map((item) => (
                <li key={item.id}>
                  <details className="modulePanel">
                    <summary>
                      <span className="moduleCode" aria-hidden="true">
                        {item.code}
                      </span>
                      <span className="moduleTitle">{item.title}</span>
                    </summary>
                    <p>{item.text}</p>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section" id="keamanan" aria-labelledby="keamanan-heading">
          <p className="sectionCode" aria-hidden="true">
            SECTION 03/03 _ KESELAMATAN
          </p>
          <div className="wrap split">
            <div>
              <h2 id="keamanan-heading">Keselamatan dan privasi</h2>
              <p>
                Fitur keselamatan dasar tidak dikunci di balik langganan berbayar. Lokasi dibagikan
                selama sesi konvoi, dan laporan bahaya punya masa berlaku serta bisa dikonfirmasi
                ulang oleh rider lain.
              </p>
              <p>
                RiderJourney tidak mengklaim menghubungi layanan darurat resmi. Fitur kontak darurat
                dan SOS belum tersedia, jadi jangan mengandalkan aplikasi ini untuk bantuan darurat.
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
            <p className="sectionCode sectionCodeLeft" aria-hidden="true">
              STATUS _ SISTEM
            </p>
            <h2 id="unduh-heading">Status aplikasi</h2>
            <p>
              Backend sudah dijalankan dalam mode production dengan OIDC (Keycloak self-host) dan
              lulus drill backup/restore pada 10 Desember 2026. Aplikasi Android belum tersedia
              untuk umum: belum ada build publik dan belum ada tautan unduhan. Sampai build Android
              tersedia untuk umum, halaman ini berfungsi sebagai halaman produk publik, bukan
              halaman unduh.
            </p>
            <ul className="statusList">
              {statusLines.map((line) => (
                <li key={line.code}>
                  <p className="logCode">
                    {line.code} _ <span className="stateTag">{line.state}</span>
                  </p>
                  <p>{line.text}</p>
                </li>
              ))}
            </ul>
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
