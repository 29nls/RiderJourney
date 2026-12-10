import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '@/components/site';
import { termsParagraphs } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Syarat layanan | RiderJourney',
  description: 'Syarat penggunaan singkat RiderJourney untuk halaman publik.',
};

export default function TermsPage() {
  return (
    <>
      <a className="skipLink" href="#main">
        Langsung ke isi utama
      </a>
      <SiteHeader />
      <main id="main" className="legalMain">
        <div className="wrap narrow">
          <h1>Syarat layanan</h1>
          <p className="legalLead">
            Ringkasan untuk halaman publik. Teks final syarat layanan disiapkan sebelum pendaftaran
            publik dibuka.
          </p>
          {termsParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
