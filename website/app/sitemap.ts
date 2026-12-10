import type { MetadataRoute } from 'next';

// Domain production belum ditetapkan (PRD: nama final dan domain ditetapkan
// terpisah). Sitemap sengaja tidak berisi URL absolut sampai NEXT_PUBLIC_SITE_URL
// diisi dengan domain HTTPS final. Lihat website/README.md bagian Produksi.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteUrl) {
    return [];
  }

  const now = new Date();
  return [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'monthly', priority: 1 },
    { url: `${siteUrl}/privasi`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${siteUrl}/syarat`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${siteUrl}/kesiapan`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
  ];
}
