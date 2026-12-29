import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Underclash Studio | 3D Animation Workspace',
  description: 'A precision browser-based 3D character animation studio.',
  applicationName: 'Underclash Studio',
};

export const viewport: Viewport = {
  themeColor: '#0b1017',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
