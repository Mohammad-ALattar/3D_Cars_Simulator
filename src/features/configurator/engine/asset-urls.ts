/**
 * Engine asset URLs that the page bundle also needs (preload hints). No three.js imports here: this
 * module is imported outside the lazily loaded viewer.
 */

/** Pre-baked night-studio PMREM (`pnpm assets:bake-env`, scripts/assets/bake-studio.ts). */
export const STUDIO_ENV_URL = '/env/studio.v1.ktx2';

/**
 * Runs `fn` right after the next paint: a frame is requested, and the callback runs in a task queued
 * from it, i.e. after that frame has been presented. Used so WebGL work triggered by a click does not
 * delay the paint that shows the click's result (INP).
 */
export function afterNextPaint(fn: () => void): void {
  requestAnimationFrame(() => setTimeout(fn, 0));
}
