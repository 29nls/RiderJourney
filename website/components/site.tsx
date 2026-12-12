import Link from 'next/link';

const navItems = [
  { href: '/#cara-kerja', label: 'Cara konvoi bekerja' },
  { href: '/#modul', label: 'Modul aplikasi' },
  { href: '/#keamanan', label: 'Keselamatan dan privasi' },
  { href: '/#unduh', label: 'Status aplikasi' },
];

/**
 * Pola loader layar penuh dari referensi, direkreasi dengan kode sendiri.
 * CSS-only: menghilang setelah animasi selesai, tanpa JS.
 * Di prefers-reduced-motion durasi animasi dipaksa hampir nol oleh blok
 * reduced-motion global, jadi loader langsung hilang.
 */
export function LoaderOverlay() {
  return (
    <div className="loaderOverlay" aria-hidden="true">
      <span className="loaderMark">RJ</span>
      <span className="loaderWord">RIDERJOURNEY</span>
      <span className="loaderBar">
        <span className="loaderFill" />
      </span>
    </div>
  );
}

/**
 * Pola gerbang masuk dari referensi (panel dua aksi), direkreasi native.
 * Bukan age-gate: tidak ada batasan usia di produk ini. Isinya ringkasan
 * privasi publik plus dua jalur lanjut. Memakai <details> agar bekerja
 * tanpa JavaScript dan konten halaman tetap terbaca bila tidak dibuka.
 */
export function EntryGate() {
  return (
    <details className="entryGate">
      <summary className="entryGateToggle">
        <span>RiderJourney _ Gerbang masuk</span>
        <span className="entryGateHint" aria-hidden="true">
          <span className="entryGateHintClosed">Buka</span>
          <span className="entryGateHintOpen">Tutup _</span>
        </span>
      </summary>
      <div className="entryGateBody">
        <p className="entryGateHeading">Satu rombongan, satu rute.</p>
        <p>
          Website publik RiderJourney. Halaman ini tidak membuka data member privat,
          agenda internal, atau lokasi anggota di luar sesi konvoi yang aktif.
        </p>
        <div className="entryGateActions">
          <a className="button primary" href="#cara-kerja">
            Mulai dari cara konvoi bekerja
          </a>
          <Link className="button" href="/kesiapan">
            Lihat status kesiapan
          </Link>
        </div>
      </div>
    </details>
  );
}

export function SiteHeader() {
  return (
    <header className="siteHeader">
      <div className="wrap headerInner">
        <Link className="brandLink" href="/" aria-label="RiderJourney, ke beranda">
          <span className="brandMark" aria-hidden="true">
            RJ
          </span>
          <span>
            <strong>RiderJourney</strong>
            <small>Touring, konvoi, komunitas</small>
          </span>
        </Link>
        <nav aria-label="Navigasi utama">
          <ul className="navList">
            {navItems.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="siteFooter">
      <div className="wrap footerInner">
        <div className="footerBrand">
          <p className="footerWordmark">RiderJourney</p>
          <p>
            <span>Pendamping touring motor untuk rute, konvoi, dan komunitas.</span>
          </p>
        </div>
        <nav aria-label="Tautan bawah">
          <ul className="footerLinks">
            <li>
              <Link href="/privasi">Kebijakan privasi</Link>
            </li>
            <li>
              <Link href="/syarat">Syarat layanan</Link>
            </li>
            <li>
              <Link href="/kesiapan">Kesiapan production</Link>
            </li>
            <li>
              <Link href="/#unduh">Status aplikasi</Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}

export function AppDownload() {
  return (
    <p className="downloadNote">
      Unduhan Android belum tersedia untuk umum. Tautan unduhan resmi ditambahkan di sini setelah
      rilis publik siap.
    </p>
  );
}
