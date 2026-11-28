import { describe, expect, it } from 'vitest';

import { DEFAULT_BRAND } from '@/config/tenant';
import { brandToCssVars, readableForeground } from '@/lib/tenancy/brand';

describe('brandToCssVars', () => {
  it('maps a valid brand to CSS variables', () => {
    expect(
      brandToCssVars({ logoUrl: null, primary: '#AABBCC', accent: '#112233', radius: 0.5 }),
    ).toEqual({
      '--brand-primary': '#aabbcc',
      '--brand-accent': '#112233',
      '--brand-accent-foreground': '#ffffff',
      '--brand-radius': '0.5rem',
    });
  });

  it('falls back to defaults on values that could inject CSS', () => {
    const vars = brandToCssVars({
      logoUrl: null,
      primary: 'red; background: url(https://evil.test)',
      accent: '#112233',
      radius: 0.5,
    });
    expect(vars['--brand-primary']).toBe(DEFAULT_BRAND.primary);
    expect(vars['--brand-accent']).toBe(DEFAULT_BRAND.accent);
  });

  it('falls back to defaults on out-of-range radius or garbage input', () => {
    expect(brandToCssVars({ ...DEFAULT_BRAND, radius: 50 })['--brand-radius']).toBe(
      `${DEFAULT_BRAND.radius}rem`,
    );
    expect(brandToCssVars(null)['--brand-primary']).toBe(DEFAULT_BRAND.primary);
  });
});

describe('readableForeground', () => {
  it('picks the higher-contrast text color', () => {
    expect(readableForeground('#ffffff')).toBe('#000000');
    expect(readableForeground('#000000')).toBe('#ffffff');
    expect(readableForeground('#facc15')).toBe('#000000'); // yellow
    expect(readableForeground('#1d4ed8')).toBe('#ffffff'); // dark blue
  });
});
