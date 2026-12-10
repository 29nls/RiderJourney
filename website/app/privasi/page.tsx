import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '@/components/site';
import { privacyParagraphs } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Kebijakan privasi | RiderJourney',
  description: 'Ringkasan singkat pemrosesan data RiderJourney untuk halaman publik.',
};

export default function PrivacyPage() {
  return (
    <>
      <a className="skipLink" href="#main">
        Langsung ke isi utama
      </a>
      <SiteHeader />
      <main id="main" className="legalMain">
        <div className="wrap narrow">
          <h1>Kebijakan privasi</h1>
          <p className="legalLead">
            Ringkasan untuk halaman publik. Teks final kebijakan privasi aplikasi disiapkan sebelum
            pendaftaran publik dibuka.
          </p>
          {privacyParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
