import Link from 'next/link';

const navItems = [
  { href: '/#cara-kerja', label: 'Cara konvoi bekerja' },
  { href: '/#modul', label: 'Modul aplikasi' },
  { href: '/#keamanan', label: 'Keselamatan dan privasi' },
  { href: '/#unduh', label: 'Status aplikasi' },
];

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
        <p>
          <strong>RiderJourney</strong>
          <span> Pendamping touring motor untuk rute, konvoi, dan komunitas.</span>
        </p>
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
