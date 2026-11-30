import { ImageResponse } from 'next/og';

import { DEFAULT_LOCALE, isLocale } from '@/i18n/locales';
import { siteMessages } from '@/i18n/messages/site';
import { renderShareCard } from '@/lib/og/card';
import { brandToCssVars } from '@/lib/tenancy/brand';
import { getTenantBySlug } from '@/lib/tenancy/queries';

const size = { width: 1200, height: 630 };
/**
 * Cached by browsers for an hour and by the CDN for a day (served stale while it regenerates), so
 * crawlers never trigger a render per request; a branding change shows within a day.
 */
const CACHE_CONTROL = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';

/**
 * Tenant share image: shop name and headline on the studio background, in the tenant's accent.
 * A route handler, not opengraph-image.tsx: metadata images under a route group get a hashed URL,
 * and the tenant pages need a stable one (/og-image on the tenant host).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ tenant: string; locale: string }> },
) {
  const { tenant: slug, locale: raw } = await params;
  const tenant = await getTenantBySlug(slug);
  const locale = isLocale(raw) ? raw : (tenant?.defaultLocale ?? DEFAULT_LOCALE);
  const name = tenant?.name ?? '';
  // Validated colour (same path as the site's CSS variables).
  const accent = brandToCssVars(tenant?.brand)['--brand-accent'];
  try {
    const png = await renderShareCard({
      title: name,
      headline: siteMessages[locale].heroHeadline,
      accent,
      locale,
    });
    return new Response(new Uint8Array(png), {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': CACHE_CONTROL },
    });
  } catch (error) {
    console.error('[og] tenant share card failed, using the fallback', error);
  }
  const siteCopy = siteMessages.en;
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
      <div style={{ fontSize: 40, display: 'flex' }}>{name}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ width: 96, height: 8, background: accent, borderRadius: 4 }} />
        <div style={{ fontSize: 64, lineHeight: 1.05, maxWidth: 960, display: 'flex' }}>
          {siteCopy.heroHeadline}
        </div>
      </div>
    </div>,
    { ...size, headers: { 'Cache-Control': CACHE_CONTROL } },
  );
}
