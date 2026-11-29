import { brandSchema, DEFAULT_BRAND, type Brand } from '@/config/tenant';

export type BrandCssVars = Record<
  | '--brand-primary'
  | '--brand-accent'
  | '--brand-accent-foreground'
  | '--brand-accent-text'
  | '--brand-radius',
  string
>;

/** Lightest dark surface accent-coloured text sits on (studio surface-2, globals.css). */
export const DARK_TEXT_SURFACE = '#1d2026';
/** WCAG AA for body text. */
export const TEXT_CONTRAST = 4.5;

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
    '--brand-accent-text': accentTextOnDark(brand.accent),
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

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The accent as a text colour on the dark studio surfaces: the accent itself when it already
 * reaches AA there, otherwise mixed towards white in small steps until it does (white always
 * passes). Buttons keep the raw accent with readableForeground() labels.
 */
export function accentTextOnDark(hex: string): string {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let step = 0; step <= 20; step++) {
    const t = step / 20;
    const mixed = `#${rgb
      .map((c) =>
        Math.round(c + (255 - c) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
    if (contrastRatio(mixed, DARK_TEXT_SURFACE) >= TEXT_CONTRAST) return mixed;
  }
  return '#ffffff';
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
