import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/site';

export default function NotFound() {
  return (
    <>
      <a className="skipLink" href="#main">
        Langsung ke isi utama
      </a>
      <SiteHeader />
      <main id="main" className="legalMain">
        <div className="wrap narrow">
          <h1>Halaman tidak ditemukan</h1>
          <p className="legalLead">
            Alamat yang dibuka tidak ada di website ini. Periksa kembali tautan, atau kembali ke
            beranda.
          </p>
          <p>
            <Link href="/">Kembali ke beranda RiderJourney</Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
