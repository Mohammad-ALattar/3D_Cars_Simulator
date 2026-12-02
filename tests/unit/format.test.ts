import { describe, expect, it } from 'vitest';

import { formatNumber, formatPercent, plural } from '@/i18n/format';
import { settingsMessages } from '@/i18n/messages/settings';

describe('locale formatting', () => {
  it('Arabic uses Western digits (PLAN D6)', () => {
    expect(formatNumber('ar', 1234)).toMatch(/^1[,٬]?234$/);
    expect(formatPercent('ar', 35)).toContain('35');
    expect(formatPercent('ar', 35)).not.toMatch(/[٠-٩]/);
    expect(formatPercent('en', 35)).toBe('35%');
  });

  it('picks Arabic plural forms by count', () => {
    const forms = { one: 'صورة', two: 'صورتين', few: 'صور', many: 'صورة', other: 'صورة' };
    expect([1, 2, 5, 30, 100].map((n) => plural('ar', n, forms))).toEqual([
      'صورة',
      'صورتين',
      'صور',
      'صورة',
      'صورة',
    ]);
    expect(plural('en', 2, { one: 'photo', other: 'photos' })).toBe('photos');
    // `other` is the fallback for a missing form.
    expect(plural('ar', 2, { other: 'صور' })).toBe('صور');
  });

  it('the gallery counter reads naturally in Arabic', () => {
    expect(settingsMessages.ar.gallery.count(3, 30)).toBe('3 من 30 صورة');
    expect(settingsMessages.ar.gallery.count(1, 5)).toBe('1 من 5 صور');
  });
});
