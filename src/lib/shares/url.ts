import 'server-only';

import { type Locale } from '@/i18n/locales';
import { urlOn } from '@/lib/seo/canonical';
import { getTenantCanonicalOrigin } from '@/lib/seo/tenant';

import { sharePath } from './rules';

/** Absolute URL of a share page on the shop's canonical origin, in `locale`. */
export async function shareUrl(tenant: { id: string; slug: string }, locale: Locale, id: string) {
  return urlOn(await getTenantCanonicalOrigin(tenant), sharePath(locale, id));
}
