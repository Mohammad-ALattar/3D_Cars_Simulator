import { test as base } from '@playwright/test';

import { dirOf, type Locale } from '@/i18n/locales';
import { commonMessages } from '@/i18n/messages/common';
import { configuratorMessages } from '@/i18n/messages/configurator';
import { marketingMessages } from '@/i18n/messages/marketing';
import { siteMessages } from '@/i18n/messages/site';

/**
 * Locale-aware specs: they run in both Playwright projects (`chromium` = English browser,
 * `chromium-ar` = Arabic browser). URLs without a locale are redirected by Accept-Language, so the
 * same spec exercises /en or /ar; `m` is the matching copy, `lang` the locale.
 */
export const test = base.extend<{
  lang: Locale;
  m: {
    common: (typeof commonMessages)['en'];
    marketing: (typeof marketingMessages)['en'];
    site: (typeof siteMessages)['en'];
    configurator: (typeof configuratorMessages)['en'];
  };
  /** The key that moves to the next radio in reading order (ArrowLeft in RTL). */
  nextKey: 'ArrowRight' | 'ArrowLeft';
}>({
  lang: async ({}, provide, testInfo) => {
    await provide(testInfo.project.use.locale?.startsWith('ar') ? 'ar' : 'en');
  },
  m: async ({ lang }, provide) => {
    await provide({
      common: commonMessages[lang],
      marketing: marketingMessages[lang],
      site: siteMessages[lang],
      configurator: configuratorMessages[lang],
    });
  },
  nextKey: async ({ lang }, provide) => {
    await provide(dirOf(lang) === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
  },
});

export { expect } from '@playwright/test';
