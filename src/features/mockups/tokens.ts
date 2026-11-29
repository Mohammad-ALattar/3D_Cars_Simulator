/**
 * Design-direction proposal (Phase 3 step a, dev mockups only). Nothing here is used by real pages
 * until the direction is approved; then the chosen tokens move into globals.css.
 */
import { readableForeground } from '@/lib/tenancy/brand';

/** Night-studio neutrals: the car is the only bright object (PLAN §7). */
export const PLATFORM_NEUTRALS = [
  { name: '--studio-bg', value: '#0b0c0e', use: 'Page and 3D background' },
  { name: '--studio-surface', value: '#14161a', use: 'Section bands, cards on dark' },
  { name: '--studio-surface-2', value: '#1d2026', use: 'Raised cards, inputs on dark' },
  { name: '--studio-line', value: '#2a2e36', use: 'Hairlines on dark' },
  { name: '--studio-text', value: '#f4f5f7', use: 'Text on dark' },
  { name: '--studio-text-muted', value: '#9aa1ab', use: 'Secondary text on dark' },
  { name: '--glass', value: '#ffffff', use: 'Configurator panels (95% white glass)' },
  { name: '--ink', value: '#111317', use: 'Text on glass / light' },
] as const;

/** Platform accent: Volt Cyan (chosen in the Phase 3 design review). Tenant accents override it. */
export { PLATFORM_ACCENT } from '@/features/marketing/brand';

/** The candidates that were compared; kept for the tokens page. */
export const ACCENT_OPTIONS = [
  {
    id: 'cyan',
    name: 'Volt Cyan',
    value: '#22d3ee',
    note: 'Chosen: reads as film/glass, distinct from typical shop reds',
  },
  {
    id: 'blue',
    name: 'Signal Blue',
    value: '#4f7cff',
    note: 'Classic SaaS trust colour; close to the default tenant blue',
  },
  {
    id: 'violet',
    name: 'Ion Violet',
    value: '#a78bfa',
    note: 'Most distinctive; weakest link to automotive',
  },
] as const;
export type AccentId = (typeof ACCENT_OPTIONS)[number]['id'];
export const CHOSEN_ACCENT: AccentId = 'cyan';

/** Fictional sample shops for the tenant mockups (no real brand names). */
export const SAMPLE_TENANTS = [
  { id: 'red', name: 'Sample Tint Shop', accent: '#e11d48' },
  { id: 'amber', name: 'Example Auto Film', accent: '#f59e0b' },
  { id: 'teal', name: 'Placeholder Detailing', accent: '#14b8a6' },
] as const;
export type SampleTenantId = (typeof SAMPLE_TENANTS)[number]['id'];

export const SAMPLE_CONTACT = {
  address: '100 Example Street, Springfield',
  phone: '+1 555 0100',
  email: 'hello@example.com',
  hours: 'Mon–Fri 8:00–18:00 · Sat 9:00–14:00',
};

export { readableForeground };

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Typography scale: Orbitron (display) for headings/big numbers only, Geist for everything else. */
export const TYPE_SCALE = [
  {
    name: 'Display XL',
    font: 'display',
    cls: 'text-5xl sm:text-7xl leading-[1.05]',
    size: '48 / 72 px',
    sample: 'Design yours',
  },
  {
    name: 'Display L',
    font: 'display',
    cls: 'text-4xl sm:text-5xl leading-[1.1]',
    size: '36 / 48 px',
    sample: 'See it with your brand',
  },
  {
    name: 'Display M',
    font: 'display',
    cls: 'text-2xl sm:text-3xl leading-tight',
    size: '24 / 30 px',
    sample: 'How it works',
  },
  {
    name: 'Big number',
    font: 'display',
    cls: 'text-4xl tabular-nums',
    size: '36 px',
    sample: '35%',
  },
  {
    name: 'H3',
    font: 'sans',
    cls: 'text-xl font-semibold',
    size: '20 px / 600',
    sample: 'Lead inbox',
  },
  {
    name: 'Body L',
    font: 'sans',
    cls: 'text-lg leading-relaxed',
    size: '18 px / 1.6',
    sample: 'Customers configure film and tint on a live 3D model, then send you the exact build.',
  },
  {
    name: 'Body M',
    font: 'sans',
    cls: 'text-base leading-relaxed',
    size: '16 px / 1.6',
    sample: 'Every request arrives with the vehicle, colour, film and shades.',
  },
  {
    name: 'Body S',
    font: 'sans',
    cls: 'text-sm',
    size: '14 px',
    sample: 'Listed in your quote, not shown in the preview.',
  },
  {
    name: 'Caption / eyebrow',
    font: 'sans',
    cls: 'text-xs font-semibold uppercase tracking-[0.18em]',
    size: '12 px / 600, +18%',
    sample: 'Step 3 of 6',
  },
  {
    name: 'Button',
    font: 'sans',
    cls: 'text-sm font-medium',
    size: '14 px / 500',
    sample: 'Request access',
  },
] as const;
