import { ImageResponse } from 'next/og';

import { marketingMessages } from '@/i18n/messages/marketing';
import { env } from '@/env';
import { DEFAULT_LOCALE, isLocale } from '@/i18n/locales';
import { renderShareCard } from '@/lib/og/card';

export const alt = marketingMessages.en.hero.headline;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Platform share image: name and headline on the studio background, Volt Cyan accent, in the
 * page's locale (src/lib/og/card.ts). If text rendering fails, the English next/og card.
 */
export default async function OpengraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  try {
    const png = await renderShareCard({
      title: env.PLATFORM_NAME,
      headline: marketingMessages[locale].hero.headline,
      accent: '#22d3ee',
      locale,
    });
    return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
  } catch (error) {
    console.error('[og] share card failed, using the fallback', error);
  }
  const marketingCopy = marketingMessages.en;
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        background: 'linear-gradient(135deg, #0b0c0e 0%, #14161a 60%, #0b0c0e 100%)',
        color: '#f4f5f7',
      }}
    >
      <div style={{ fontSize: 34, letterSpacing: 2, display: 'flex' }}>{env.PLATFORM_NAME}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ width: 96, height: 8, background: '#22d3ee', borderRadius: 4 }} />
        <div style={{ fontSize: 72, lineHeight: 1.05, maxWidth: 900, display: 'flex' }}>
          {marketingCopy.hero.headline}
        </div>
      </div>
    </div>,
    size,
  );
}
