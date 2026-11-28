import { brandSchema, DEFAULT_BRAND, type Brand } from '@/config/tenant';

export type BrandCssVars = Record<
  '--brand-primary' | '--brand-accent' | '--brand-accent-foreground' | '--brand-radius',
  string
>;

/**
 * Brand jsonb → CSS custom properties for the tenant layout. Values are re-validated here
 * (strict hex colors, bounded radius), so a bad DB value can never inject arbitrary CSS:
 * invalid input falls back to the neutral defaults.
 */
export function brandToCssVars(input: unknown): BrandCssVars {
  const parsed = brandSchema.safeParse(input);
  const brand: Brand = parsed.success ? parsed.data : DEFAULT_BRAND;
  return {
    '--brand-primary': brand.primary.toLowerCase(),
    '--brand-accent': brand.accent.toLowerCase(),
    '--brand-accent-foreground': readableForeground(brand.accent),
    '--brand-radius': `${brand.radius}rem`,
  };
}

/** Black or white, whichever has the higher WCAG contrast ratio against `hex`. */
export function readableForeground(hex: string): '#000000' | '#ffffff' {
  const l = relativeLuminance(hex);
  const contrastWithWhite = 1.05 / (l + 0.05);
  const contrastWithBlack = (l + 0.05) / 0.05;
  return contrastWithBlack >= contrastWithWhite ? '#000000' : '#ffffff';
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
