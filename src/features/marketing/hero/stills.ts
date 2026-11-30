/**
 * Build-time renders of the hero at each story frame (`pnpm assets:hero-stills`). Frame 1 is the
 * hero's poster (its first 3D frame, same framing: seamless crossfade); all five are the
 * reduced-motion hero. Bump the version after re-rendering.
 */
export const HERO_STILLS_VERSION = 2;
export type HeroForm = 'desktop' | 'mobile';
export const heroStillUrl = (frameId: string, form: HeroForm) =>
  `/posters/hero-${frameId}-${form}.v${HERO_STILLS_VERSION}.webp`;

/** Viewports the stills are rendered at: the hero canvas on desktop, its middle band on phones. */
export const HERO_STILL_VIEWPORTS: Record<
  HeroForm,
  { width: number; height: number; dpr: number }
> = {
  desktop: { width: 1440, height: 900, dpr: 1.5 },
  mobile: { width: 430, height: 522, dpr: 2 },
};
