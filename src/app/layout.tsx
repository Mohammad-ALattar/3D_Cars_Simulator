import type { Metadata } from 'next';

import './globals.css';
import { Geist, Orbitron } from 'next/font/google';
import { cn } from '@/lib/utils';

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });
/** Display face for headings and big numbers only (PLAN §7). */
const orbitron = Orbitron({
  subsets: ['latin'],
  variable: '--font-orbitron',
  weight: ['500', '600'],
});

export const metadata: Metadata = {
  title: {
    default: process.env.PLATFORM_NAME ?? 'Configurator',
    template: `%s · ${process.env.PLATFORM_NAME ?? 'Configurator'}`,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={cn('font-sans', geist.variable, orbitron.variable)}>
      <body>{children}</body>
    </html>
  );
}
