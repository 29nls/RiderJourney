import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '@/components/site';

export const metadata: Metadata = {
  title: 'Kesiapan production',
  description:
    'Status kesiapan production RiderJourney: backend, website, Android, domain, dan legal.',
};

const readyItems = [
  'Backend lulus typecheck, test suite lokal, dan build image production (node:24-slim).',
  'Mode production dengan OIDC (Keycloak self-host) sudah dijalankan. Smoke sesi terautentikasi berhasil.',
  'Media pipeline end-to-end sudah dibuktikan di stack production: intent, presigned PUT SigV4, verifikasi HEAD dan SHA-256 di server, scan ClamAV, signed URL, dan penghapusan via outbox.',
  'Drill backup/restore PostgreSQL nyata lulus pada 10 Desember 2026 (dump terverifikasi sha256, restore ke database scratch).',
  'Website publik ini sudah production-hardened: container standalone, security headers, robots, sitemap tanpa domain palsu, dan healthcheck.',
] as const;

const blockedItems = [
  'Domain final belum ditetapkan. PRD mencatat nama produk, identitas visual, domain, dan package name ditetapkan terpisah. Sampai domain HTTPS final ada, canonical dan sitemap absolut sengaja kosong.',
  'Teks final Kebijakan Privasi dan Syarat Layanan belum disetujui legal. Halaman /privasi dan /syarat di website ini masih ringkasan dan berlabel ringkasan.',
  'Aplikasi Android belum tersedia untuk umum: belum ada build publik, keystore rilis, Play App Signing, dan crash monitoring. Karena itu website belum memasang tautan unduhan.',
  'Hosting admin production, domain, TLS publik, dan rate limit di edge belum terhubung. CSP masih memakai unsafe-inline untuk script.',
  'Load test staging dan target p95 belum diukur. Belum ada staging dan database production terkelola.',
  'Secret manager produksi dan rotasi berkala belum dikonfigurasi. Alerting eksternal belum terhubung.',
  'Fitur kontak darurat dan SOS (SAF-06/07) belum tersedia: belum ada endpoint atau layar SOS.',
  'Bucket S3 terkelola produksi (kebijakan Block Public Access, IAM least-privilege, SSE, rotasi kredensial) belum diverifikasi terhadap AWS nyata. Yang sudah diuji adalah SeaweedFS self-host.',
  'Konten publik komunitas (CMT-07) belum dibuat karena butuh API konten publik dan persetujuan owner komunitas.',
] as const;

export default function ReadinessPage() {
  return (
    <>
      <a className="skipLink" href="#main">
        Langsung ke isi utama
      </a>
      <SiteHeader />
      <main id="main" className="legalMain">
        <div className="wrap narrow">
          <h1>Kesiapan production</h1>
          <p className="logCode" aria-hidden="true">
            SYS / READINESS _ BELUM SIAP PRODUKSI
          </p>
          <p className="legalLead">
            Status keseluruhan: BELUM SIAP PRODUKSI untuk publik. Website ini sudah dikeraskan
            untuk production, tetapi domain final, teks legal final, dan rilis Android publik
            masih BLOCKED. Sumber status: docs/PRODUCTION_READINESS.md.
          </p>

          <h2>Sudah lulus</h2>
          <ul className="factList">
            {readyItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <h2>Belum / BLOCKED</h2>
          <ul className="factList">
            {blockedItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <p>
            Detail per fase ada di docs/PRODUCTION_READINESS.md dan laporan fase di root repository.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
