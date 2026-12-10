import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'RiderJourney',
  description:
    'Aplikasi pendamping touring motor: rute, konvoi dengan lokasi langsung, chat, laporan bahaya, garasi, dan komunitas.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
