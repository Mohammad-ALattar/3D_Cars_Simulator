import { type Configuration, type Vlt } from '@/config/domain';
import { DEFAULT_CONFIGURATION } from '@/features/configurator';

import { PLATFORM_ACCENT } from '../brand';
import { type HeroFx } from './hero-store';

export const BASE_CONFIG: Configuration = {
  ...DEFAULT_CONFIGURATION,
  vehicle: 'coupe',
};

const RED = '#b3121b';
const TINT_STEPS: (Vlt | null)[] = [null, 70, 50, 35, 20, 5];

/** Hero storyboard (PLAN §7): rotate → paint → PPF → tint → CTA. Ranges are scroll progress 0–1. */
export interface StoryFrameSpec {
  id: string;
  title: string;
  body: string;
  range: [number, number];
  motion: string;
  /** Scroll progress the static frame (storyboard, reduced motion) is taken at. */
  still: number;
}

export const STORY: StoryFrameSpec[] = [
  {
    id: 'rotate',
    title: 'Every angle',
    body: 'A real-time 3D model in a night studio. Scroll turns the car.',
    range: [0, 0.2],
    motion: 'Camera orbits from the front three-quarter view to the side profile.',
    still: 0,
  },
  {
    id: 'paint',
    title: 'Their colour',
    body: 'Customers match their own paint before choosing film.',
    range: [0.2, 0.4],
    motion:
      'A light line sweeps nose to tail and leaves the new colour behind it (no colour blend).',
    still: 0.3,
  },
  {
    id: 'ppf',
    title: 'Protection, visible',
    body: 'Paint protection film shown on the exact panels it covers.',
    range: [0.4, 0.6],
    motion:
      'Full-front film: the covered panels glow in the accent, a sheen sweeps across them, then it settles to clear gloss.',
    still: 0.49,
  },
  {
    id: 'tint',
    title: 'Shade by shade',
    body: 'Window tint darkens step by step, with legal limits flagged.',
    range: [0.6, 0.8],
    motion:
      'Rear three-quarter view on the glass; a lit cabin behind it; 70 → 50 → 35 → 20 → 5% VLT.',
    still: 0.79,
  },
  {
    id: 'cta',
    title: 'Ready to quote',
    body: 'The finished build, one tap from a quote request.',
    range: [0.8, 1],
    motion: 'Camera settles on the front three-quarter view; the call to action fades in.',
    still: 1,
  },
];

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);
const deg = (d: number) => (d * Math.PI) / 180;

/**
 * Camera keyframes: [progress, view angle from the nose (°), extra polar (°, + = lower), zoom].
 * The overview preset looks from 48° (front three-quarter); the offsets are relative to it.
 */
const OVERVIEW_ANGLE = 48;
const CAMERA: [number, number, number, number][] = [
  [0, 48, 0, 1],
  [0.17, 90, 8, 0.95],
  [0.38, 90, 8, 0.95],
  [0.45, 28, -6, 0.9],
  [0.58, 28, -6, 0.9],
  [0.65, 115, 4, 0.92],
  [0.8, 115, 4, 0.92],
  [0.92, 48, 0, 1.02],
  [1, 48, 0, 1.02],
];

function cameraAt(p: number): HeroFx['orbit'] {
  let i = 0;
  /* eslint-disable @typescript-eslint/no-non-null-assertion -- i stays within 0..CAMERA.length - 2 */
  while (i < CAMERA.length - 2 && p > CAMERA[i + 1]![0]) i++;
  const [p0, a0, e0, z0] = CAMERA[i]!;
  const [p1, a1, e1, z1] = CAMERA[i + 1]!;
  /* eslint-enable @typescript-eslint/no-non-null-assertion */
  const t = smooth(clamp01((p - p0) / (p1 - p0 || 1)));
  return {
    // Negative azimuth turns from the front three-quarter towards the side (camera-controls).
    azimuth: -deg(a0 + (a1 - a0) * t - OVERVIEW_ANGLE),
    polar: deg(e0 + (e1 - e0) * t),
    zoom: z0 + (z1 - z0) * t,
  };
}

const withTint = (c: Configuration, vlt: Vlt | null): Configuration =>
  vlt === null
    ? c
    : {
        ...c,
        tint: {
          ...c.tint,
          productId: 'ceramic',
          frontSide: vlt,
          rearSide: vlt,
          rearWindshield: vlt,
        },
      };

export interface HeroState {
  config: Configuration;
  fx: HeroFx;
  /** 1 = full headline (frame 1); fades and shrinks as the car takes over. */
  headline: number;
  ctaOpacity: number;
  index: number;
}

/** Scroll progress → hero state. Pure; the live hero writes it to the store on scroll. */
export function heroStateAt(p: number, accent: string = PLATFORM_ACCENT): HeroState {
  const seg = (from: number, to: number) => clamp01((p - from) / (to - from));

  // Paint: white until the wipe, then a hard nose-to-tail wipe to red.
  const wipeT = seg(0.21, 0.37);
  let config: Configuration =
    wipeT < 1
      ? BASE_CONFIG
      : { ...BASE_CONFIG, paint: { custom: true, hex: RED, finish: 'solid' } };

  // PPF: full-front gloss from 0.4; the accent glow and sheen only make the coverage readable.
  if (p >= 0.4)
    config = { ...config, ppf: { ...config.ppf, package: 'full-front', finish: 'gloss' } };
  const glow = Math.min(seg(0.4, 0.44), 1 - seg(0.54, 0.6));

  // Tint: lit cabin, then 70 → 5% VLT.
  const tintIndex = Math.min(
    TINT_STEPS.length - 1,
    Math.floor(seg(0.63, 0.77) * TINT_STEPS.length),
  );
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- tintIndex is clamped to the array
  config = withTint(config, TINT_STEPS[tintIndex]!);

  return {
    config,
    fx: {
      orbit: cameraAt(p),
      wipe: wipeT > 0 && wipeT < 1 ? { t: wipeT, hex: RED } : null,
      sheen: glow > 0 ? { t: seg(0.43, 0.55), glow, hex: accent } : null,
      cabin: Math.min(seg(0.58, 0.64), 1 - 0.5 * seg(0.82, 0.92)),
    },
    headline: 1 - seg(0.05, 0.13),
    ctaOpacity: seg(0.84, 0.95),
    index: storyIndexAt(p),
  };
}

export const storyIndexAt = (p: number) =>
  Math.max(
    0,
    STORY.findIndex((f, i) => p >= f.range[0] && (p < f.range[1] || i === STORY.length - 1)),
  );
