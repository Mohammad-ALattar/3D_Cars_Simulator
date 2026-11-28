import { describe, expect, it } from 'vitest';

import { safeRedirectPath } from '@/config/auth';

describe('safeRedirectPath', () => {
  it('keeps same-origin relative paths', () => {
    expect(safeRedirectPath('/admin/tenants')).toBe('/admin/tenants');
  });

  it('rejects absolute, protocol-relative and backslash URLs', () => {
    expect(safeRedirectPath('https://evil.test')).toBe('/dashboard');
    expect(safeRedirectPath('//evil.test')).toBe('/dashboard');
    expect(safeRedirectPath('/\\evil.test')).toBe('/dashboard');
    expect(safeRedirectPath(null)).toBe('/dashboard');
  });
});
