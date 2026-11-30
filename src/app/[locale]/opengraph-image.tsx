import { ImageResponse } from 'next/og';

import { marketingMessages } from '@/i18n/messages/marketing';
import { env } from '@/env';

export const alt = marketingMessages.en.hero.headline;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Platform share image: name and headline on the studio background, Volt Cyan accent. */
export default async function OpengraphImage() {
  // English for now: next/og has no Arabic glyphs without an embedded font (Phase 4 step 7).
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
