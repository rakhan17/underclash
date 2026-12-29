import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Underclash | 3D Boxing Arena',
  description: 'A real-time 3D boxing game. Step into the ring, fight the AI or challenge a friend over WebRTC.',
  applicationName: 'Underclash',
  icons: { icon: '/favicon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#080d15',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
