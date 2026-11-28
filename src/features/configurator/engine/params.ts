import { type PpfKit, type TintFilm, type Vlt } from '@/config/domain';
import { type VehicleConfig } from '@/features/vehicles';

/**
 * Pure mappings from configuration to shader parameters (unit-tested, no three.js).
 */

export interface TintParams {
  /** Linear RGB of the film. */
  color: readonly [number, number, number];
  /** Fresnel reflectance at normal incidence. */
  f0: number;
  /** 0 = clear glass, 1 = opaque. */
  opacity: number;
}

/**
 * PLAN §6.4: ceramic films are slightly clearer in colour and less reflective than standard dyed film.
 * Clear glass (VLT 100) keeps a faint base opacity so the pane still reads as glass.
 */
const FILMS: Record<TintFilm, { color: [number, number, number]; f0: number; density: number }> = {
  standard: { color: [0.012, 0.012, 0.016], f0: 0.06, density: 1 },
  ceramic: { color: [0.018, 0.02, 0.024], f0: 0.045, density: 0.96 },
  'ceramic-i3': { color: [0.02, 0.022, 0.026], f0: 0.04, density: 0.94 },
  'air-ceramic-i3': { color: [0.022, 0.024, 0.028], f0: 0.035, density: 0.92 },
};
const CLEAR_GLASS_OPACITY = 0.1;
const MAX_OPACITY = 0.97;

export function tintParams(film: TintFilm, vlt: Vlt): TintParams {
  const f = FILMS[film];
  const blocked = (1 - vlt / 100) * f.density;
  return {
    color: f.color,
    f0: vlt === 100 ? 0.04 : f.f0, // untinted: plain glass reflectance
    opacity: Math.min(MAX_OPACITY, CLEAR_GLASS_OPACITY + (1 - CLEAR_GLASS_OPACITY) * blocked),
  };
}

/** Object-space plane along `forward`: fragments with dot(pos, forward) >= plane get PPF. */
export const PPF_NONE = 1e6;
export const PPF_ALL = -1e6;

export function ppfPlane(vehicle: VehicleConfig, kit: PpfKit): number {
  switch (kit) {
    case 'none':
      return PPF_NONE;
    case 'full-car':
      return PPF_ALL;
    default:
      return vehicle.ppf[kit].from;
  }
}

export type CameraPreset = 'overview' | 'side' | 'front' | 'rear';

export interface Bounds {
  center: readonly [number, number, number];
  size: readonly [number, number, number];
}

/**
 * Camera position + target for a preset, derived from model bounds and its forward axis (PLAN §6.3:
 * no per-vehicle camera numbers unless a preset looks wrong). Y is up; `forward` is horizontal.
 */
export function cameraPreset(
  preset: CameraPreset,
  bounds: Bounds,
  forward: readonly [number, number, number],
  /** Viewport width / height. Narrow (portrait) viewports move the camera back to keep the car in frame. */
  aspect = 16 / 10,
): { position: [number, number, number]; target: [number, number, number] } {
  const [cx, cy, cz] = bounds.center;
  const radius = Math.hypot(...bounds.size) / 2;
  const [fx, , fz] = forward;
  // Right-hand side of the car (viewer's left when facing it).
  const [sx, sz] = [-fz, fx];
  const dirs: Record<CameraPreset, [number, number, number, number]> = {
    //            forward, side, up, distance factor
    overview: [0.9, 1, 0.42, 2.2],
    side: [0.08, 1, 0.12, 2.05],
    front: [1, 0.45, 0.35, 2.35],
    rear: [-1, 0.75, 0.4, 2.35],
  };
  const [a, b, up, k] = dirs[preset];
  const dx = fx * a + sx * b;
  const dz = fz * a + sz * b;
  const len = Math.hypot(dx, up, dz);
  const d = radius * k * Math.max(1, 1.45 / aspect);
  const targetY = cy - bounds.size[1] * 0.1;
  return {
    position: [cx + (dx / len) * d, targetY + (up / len) * d, cz + (dz / len) * d],
    target: [cx, targetY, cz],
  };
}
