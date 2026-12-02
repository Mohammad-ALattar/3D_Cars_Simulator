import { Geist, IBM_Plex_Sans_Arabic, Orbitron, Reem_Kufi } from 'next/font/google';

import { cn } from '@/lib/utils';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });
/** Display face for headings and big numbers only (PLAN §7). */
const orbitron = Orbitron({
  subsets: ['latin'],
  variable: '--font-orbitron',
  weight: ['500', '600'],
});
/**
 * Arabic faces (PLAN §7): IBM Plex Sans Arabic for text (pairs with Geist), Reem Kufi for display
 * (geometric Kufi, like Orbitron). They sit after the Latin faces in the stacks (globals.css), so
 * they only draw Arabic glyphs. Not preloaded: their unicode-range keeps /en pages from ever
 * downloading them, and /ar pages fetch them on first use (swap, with metric-matched fallbacks).
 */
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600'],
  variable: '--font-arabic',
  preload: false,
});
const reemKufi = Reem_Kufi({
  subsets: ['arabic'],
  weight: ['500', '600'],
  variable: '--font-arabic-display',
  preload: false,
});

/** The font variables for <html> (both root layouts: public pages and app pages). */
export const fontVariables = cn(
  geist.variable,
  orbitron.variable,
  plexArabic.variable,
  reemKufi.variable,
);
