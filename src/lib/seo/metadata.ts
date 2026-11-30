import 'server-only';

import { type Metadata } from 'next';

import { env } from '@/env';
import { localeHref } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';
import { platformUrl } from '@/lib/urls';

/**
 * Metadata for a public platform page. The canonical URL is always built from the configured
 * platform URL, never from the request host (previews and aliases never become canonical), in
 * the request's locale (`/ar/features`).
 */
export async function platformPageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  /** Home: "PLATFORM_NAME · title" instead of the "%s · PLATFORM_NAME" template. */
  absoluteTitle?: boolean;
}): Promise<Metadata> {
  const locale = await getLocale();
  const url = platformUrl(localeHref(locale, path));
  // A page's openGraph replaces the parent's entirely, so the share image is listed explicitly
  // (app/[locale]/opengraph-image.tsx: outside the route groups, which would hash its URL).
  const images = [
    { url: localeHref(locale, '/opengraph-image'), width: 1200, height: 630, alt: title },
  ];
  return {
    title: absoluteTitle ? { absolute: `${env.PLATFORM_NAME} · ${title}` } : title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: env.PLATFORM_NAME, type: 'website', images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}
