import { describe, expect, it } from 'vitest';

import { DEFAULT_BRAND } from '@/config/tenant';
import {
  accentTextOnDark,
  brandToCssVars,
  contrastRatio,
  DARK_TEXT_SURFACE,
  readableForeground,
} from '@/lib/tenancy/brand';

describe('brandToCssVars', () => {
  it('maps a valid brand to CSS variables', () => {
    expect(
      brandToCssVars({ logoUrl: null, primary: '#AABBCC', accent: '#112233', radius: 0.5 }),
    ).toEqual({
      '--brand-primary': '#aabbcc',
      '--brand-accent': '#112233',
      '--brand-accent-foreground': '#ffffff',
      '--brand-accent-text': accentTextOnDark('#112233'),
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

describe('accentTextOnDark', () => {
  it('keeps an accent that already passes AA on the dark surfaces', () => {
    expect(accentTextOnDark('#22d3ee')).toBe('#22d3ee');
  });

  it('always reaches 4.5:1 on every studio surface, for any accent', () => {
    // Deterministic pseudo-random accents (LCG), plus the extremes.
    let seed = 42;
    const next = () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32);
    const accents = ['#000000', '#ffffff', '#0000ff', '#ff0000', '#1d2026'];
    for (let i = 0; i < 200; i++)
      accents.push(`#${(next() % 0x1000000).toString(16).padStart(6, '0')}`);
    for (const accent of accents) {
      const text = accentTextOnDark(accent);
      for (const surface of ['#0b0c0e', '#14161a', DARK_TEXT_SURFACE]) {
        expect(
          contrastRatio(text, surface),
          `${accent} → ${text} on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
