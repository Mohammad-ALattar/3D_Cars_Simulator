import { describe, expect, it } from 'vitest';

import { shareErrorPage } from '@/lib/shares/error-page';
import { isShareId, SHARE_TTL_MS, sharePathId, shareStatus } from '@/lib/shares/rules';
import { designKey, isValidKey, tenantOfKey } from '@/lib/storage/keys';

const TENANT = '0b6f3c4e-6a1e-4f1a-9a39-0f6b2d2f9c11';
const ID = 'AbCdEfGhIjKlMnOpQr_-12';

describe('shared designs (PLAN D15)', () => {
  it('ids are 22 base64url characters', () => {
    expect(isShareId(ID)).toBe(true);
    for (const bad of ['short', `${ID}x`, 'AbCdEfGhIjKlMnOpQr/+12', '../../etc/passwd'])
      expect(isShareId(bad), bad).toBe(false);
  });

  it('expiry: anonymous after 90 days, never while linked to a lead', () => {
    const now = new Date('2026-12-02T12:00:00Z');
    const at = (ms: number) => new Date(now.getTime() - ms);
    expect(shareStatus(null, now)).toBe('missing');
    expect(shareStatus({ leadId: null, createdAt: at(SHARE_TTL_MS - 1) }, now)).toBe('ok');
    expect(shareStatus({ leadId: null, createdAt: at(SHARE_TTL_MS) }, now)).toBe('gone');
    expect(shareStatus({ leadId: 'lead', createdAt: at(SHARE_TTL_MS * 5) }, now)).toBe('ok');
  });

  it('recognises share paths in every locale, nothing else', () => {
    expect(sharePathId(`/en/d/${ID}`)).toBe(ID);
    expect(sharePathId(`/ar/d/${ID}/`)).toBe(ID);
    expect(sharePathId(`/fr/d/${ID}`)).toBeNull();
    expect(sharePathId(`/en/d/${ID}/more`)).toBeNull();
    expect(sharePathId('/en/configure')).toBeNull();
  });

  it('snapshot keys belong to their tenant', () => {
    const key = designKey(TENANT, ID);
    expect(key).toBe(`tenants/${TENANT}/designs/${ID}.webp`);
    expect(isValidKey(key)).toBe(true);
    expect(tenantOfKey(key)).toBe(TENANT);
    expect(isValidKey(`tenants/${TENANT}/designs/../logo.webp`)).toBe(false);
  });

  it('the 404/410 page is localized, noindex, and styled only through the nonce', () => {
    const gone = shareErrorPage('gone', 'ar', 'n0nce');
    expect(gone).toContain('<html lang="ar" dir="rtl">');
    expect(gone).toContain('انتهت صلاحية رابط هذا التصميم');
    expect(gone).toContain('<meta name="robots" content="noindex">');
    expect(gone).toContain('<style nonce="n0nce">');
    expect(gone).toContain('href="/ar/configure"');
    expect(gone).not.toMatch(/<script|style="/);
    expect(shareErrorPage('missing', 'en', 'n')).toContain('Design not found');
  });
});
