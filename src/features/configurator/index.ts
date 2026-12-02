/**
 * Public, isomorphic entry of the configurator (docs/ENGINEERING.md §1). Light on purpose: no
 * three.js, no client components (tests/unit/server-boundaries.test.ts checks it). Heavy or
 * client-only pieces have their own root entries: ./viewer, ./context, ./option-card,
 * ./shade-slider, ./paint-strip.
 */
export { DEFAULT_CONFIGURATION, defaultConfiguration } from './state/defaults';
export {
  STEP_KEY,
  configurationFromParams,
  configurationToParams,
  stepFromParams,
} from './state/url';
export { cameraPreset, PPF_NONE, ppfPlane, type CameraPreset } from './engine/params';
export { STUDIO_ENV_URL, afterNextPaint } from './engine/asset-urls';
export { Poster, POSTER_VERSION, posterUrl } from './ui/Poster';
export type { PaintShaderExtension } from './engine/materials';
export type { ViewerExtension, ViewerProps } from './engine/Viewer';
