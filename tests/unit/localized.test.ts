import { describe, expect, it } from 'vitest';

import { localized, toLocalizedText, withLocale } from '@/i18n/localized';

describe('localized', () => {
  it('picks the locale, then the tenant default, then any text', () => {
    const t = { en: 'Front', ar: 'الأمام' };
    expect(localized(t, 'ar', 'en')).toBe('الأمام');
    expect(localized({ en: 'Front' }, 'ar', 'en')).toBe('Front');
    expect(localized({ ar: 'الأمام' }, 'en', 'en')).toBe('الأمام');
    expect(localized({ en: '  ', ar: 'الأمام' }, 'en', 'en')).toBe('الأمام');
    expect(localized({}, 'en', 'en')).toBeUndefined();
    expect(localized(null, 'en', 'en')).toBeUndefined();
  });

  it('reads a legacy plain string as the default-locale text', () => {
    expect(localized('Main St 1', 'ar', 'en')).toBe('Main St 1');
    expect(localized('', 'ar', 'en')).toBeUndefined();
    expect(toLocalizedText('Main St 1', 'ar')).toEqual({ ar: 'Main St 1' });
  });

  it('edits one locale and keeps the others', () => {
    expect(withLocale('Main St 1', 'ar', 'شارع 1', 'en')).toEqual({
      en: 'Main St 1',
      ar: 'شارع 1',
    });
    expect(withLocale({ en: 'a', ar: 'b' }, 'ar', ' ', 'en')).toEqual({ en: 'a' });
  });
});
