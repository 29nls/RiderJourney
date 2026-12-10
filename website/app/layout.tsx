import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { LoaderOverlay } from '@/components/site';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'RiderJourney | Pendamping touring motor',
    template: '%s | RiderJourney',
  },
  description:
    'Aplikasi pendamping touring motor: rute dan titik singgah, konvoi dengan posisi anggota selama sesi aktif, chat konvoi, laporan bahaya jalan, garasi kendaraan, dan komunitas.',
  applicationName: 'RiderJourney',
  keywords: ['touring motor', 'konvoi', 'rute touring', 'komunitas motor', 'Android'],
  authors: [{ name: 'RiderJourney' }],
  creator: 'RiderJourney',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'RiderJourney',
    title: 'RiderJourney | Pendamping touring motor',
    description:
      'Rute, konvoi, chat, laporan bahaya, garasi, dan komunitas dalam satu aplikasi Android.',
  },
  twitter: {
    card: 'summary',
    title: 'RiderJourney | Pendamping touring motor',
    description:
      'Rute, konvoi, chat, laporan bahaya, garasi, dan komunitas dalam satu aplikasi Android.',
  },
  icons: {
    icon: '/favicon.svg',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <LoaderOverlay />
        {children}
      </body>
    </html>
  );
}
