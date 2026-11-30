import { notFound, redirect } from 'next/navigation';

import { getLocale } from '@/i18n/server';
import { demoConfigureUrl } from '@/lib/marketing/demo';

/** Opens the configurator on the demo tenant; 404 without a usable demo (DEMO_TENANT_SLUG). */
export default async function DemoPage() {
  const url = await demoConfigureUrl(await getLocale());
  if (!url) notFound();
  redirect(url);
}
