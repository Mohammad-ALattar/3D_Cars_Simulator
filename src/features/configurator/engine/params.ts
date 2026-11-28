import { type PaintFinish, type PpfPackage, type TintClass, type Vlt } from '@/config/domain';
import { type VehicleConfig } from '@/features/vehicles';

/**
 * Pure mappings from configuration to shader/material parameters (unit-tested, no three.js).
 * All look tuning for paint and glass lives here, in one place (docs/CATALOG.md §1 render classes).
 */

// ─── Paint finishes ──────────────────────────────────────────────────────────────

export interface PaintParams {
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  specularIntensity: number;
  /** 0 = white specular, 1 = specular tinted by the paint colour (flake look). */
  specularTint: number;
  sheen: number;
  sheenRoughness: number;
  /** How far the sheen colour is lifted from the paint colour towards white (pearl glow). */
  sheenLift: number;
}

/**
 * `clearcoat` and `sheen` never reach 0: each toggles a shader define in three.js, so a finish change
 * would compile a new program. The floor values are visually inert.
 */
export const INERT = 1e-4;

export const PAINT_FINISHES: Record<PaintFinish, PaintParams> = {
  solid: {
    metalness: 0,
    roughness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    specularIntensity: 0.5,
    specularTint: 0,
    sheen: INERT,
    sheenRoughness: 0.5,
    sheenLift: 0,
  },
  metallic: {
    // Low metalness keeps the swatch colour; the flake look comes from the tinted specular lobe.
    metalness: 0.15,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    specularIntensity: 1,
    specularTint: 1,
    sheen: INERT,
    sheenRoughness: 0.5,
    sheenLift: 0,
  },
  pearl: {
    metalness: 0.05,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    specularIntensity: 0.6,
    specularTint: 0.3,
    sheen: 0.55,
    sheenRoughness: 0.35,
    sheenLift: 0.6,
  },
  matte: {
    metalness: 0.05,
    roughness: 0.5,
    clearcoat: INERT,
    clearcoatRoughness: 0.5,
    specularIntensity: 0.6,
    specularTint: 0,
    sheen: INERT,
    sheenRoughness: 0.5,
    sheenLift: 0,
  },
};

/**
 * Matte (satin) PPF over any finish: lowers specular and sheen; it must not wash the colour out
 * (docs/CATALOG.md §2). Applied per fragment inside the PPF region by the paint shader.
 */
export const PPF_MATTE = {
  /** Roughness floor (satin, not chalky). */
  roughness: 0.45,
  /** Satin film = a rough coat, not no coat: keeps dark paints from going dead. */
  clearcoatRoughness: 0.55,
  /** Multipliers inside the region. A half-strength coat: dark paints keep depth, never turn grey. */
  clearcoat: 0.5,
  specularIntensity: 0.55,
  sheen: 0.3,
} as const;

// ─── Window tint ─────────────────────────────────────────────────────────────────

export interface TintParams {
  /** Linear RGB of the film. */
  color: readonly [number, number, number];
  /** Fresnel reflectance at normal incidence. */
  f0: number;
  /** 0 = clear glass, 1 = opaque. */
  opacity: number;
}

/**
 * Render classes (docs/CATALOG.md §3). Ceramic classes are slightly clearer and less reflective than
 * dyed film at the same VLT; carbon has the flat, neutral "matte black" look. Clear glass (no tint)
 * keeps a faint base opacity so the pane still reads as glass.
 */
const TINT_CLASSES: Record<
  TintClass,
  { color: [number, number, number]; f0: number; density: number }
> = {
  dyed: { color: [0.014, 0.012, 0.018], f0: 0.06, density: 1 },
  carbon: { color: [0.01, 0.01, 0.01], f0: 0.045, density: 1 },
  ceramic: { color: [0.018, 0.02, 0.024], f0: 0.04, density: 0.94 },
  'ir-ceramic': { color: [0.02, 0.022, 0.026], f0: 0.035, density: 0.92 },
};
const CLEAR_GLASS: TintParams = { color: [0.02, 0.022, 0.024], f0: 0.04, opacity: 0.1 };
const MAX_OPACITY = 0.97;

/** `vlt === null` = no film on this zone. */
export function tintParams(tintClass: TintClass, vlt: Vlt | null): TintParams {
  if (vlt === null) return CLEAR_GLASS;
  const c = TINT_CLASSES[tintClass];
  const blocked = (1 - vlt / 100) * c.density;
  return {
    color: c.color,
    f0: c.f0,
    opacity: Math.min(MAX_OPACITY, CLEAR_GLASS.opacity + (1 - CLEAR_GLASS.opacity) * blocked),
  };
}

/** Visor strip: dark top band on the windshield (~5–6" along the glass). Shade: catalog tint.visorStripVlt. */
export const VISOR = { depthMeters: 0.14 } as const;

// ─── PPF coverage ────────────────────────────────────────────────────────────────

/** Object-space plane along `forward`: fragments with dot(pos, forward) >= plane get PPF. */
export const PPF_NONE = 1e6;
export const PPF_ALL = -1e6;

export function ppfPlane(vehicle: VehicleConfig, pkg: PpfPackage): number {
  switch (pkg) {
    case 'none':
      return PPF_NONE;
    case 'full-body':
      return PPF_ALL;
    case 'track': // no A-pillar/rocker regions defined yet → renders as full-front (CATALOG §6)
      return vehicle.ppf['full-front'].from;
    default:
      return vehicle.ppf[pkg].from;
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
