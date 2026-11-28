import { TINT_ZONES, type PpfPackage, type TintZone, type VehicleId } from '@/config/domain';

/**
 * Vehicle registry types (PLAN §6.3). Plain data: no three.js import, so the asset pipeline,
 * tests and the 3D engine all share it.
 *
 * All mesh names are *stable node names* in the built model: either the source node name, or
 * `{node}__{material}` produced by the pipeline's split step. Never three.js index names (`…_0_12`).
 * Matching is exact; there is no substring/keyword matching (PLAN §10.2).
 */
/** Tint zones (docs/CATALOG.md §3). `sunroof` is empty on vehicles without one. */
export const GLASS_ZONES = TINT_ZONES;
export type GlassZone = TintZone;

/**
 * Packages with an object-space clip plane. `full-body` is every paint mesh, `none` nothing.
 * `track` needs A-pillar/rocker regions (docs/CATALOG.md §6); until a vehicle defines them it
 * renders as `full-front` (the summary still lists the full Track Pack coverage).
 */
export type ClippedPpfPackage = Extract<PpfPackage, 'partial-front' | 'full-front'>;

export interface VehicleConfig {
  id: VehicleId;
  label: string;
  /** Read-only source model, relative to the repo root (see scripts/assets/README.md). */
  source: string;
  /** Built, versioned model served from /public. */
  modelUrl: string;
  /**
   * Object-space forward direction of the model (unit axis). PPF clip planes are measured along it:
   * a fragment is covered when dot(objectPosition, forward) >= plane.
   */
  forward: readonly [number, number, number];
  zones: {
    /** Paint-material meshes only. PPF never applies to glass, chrome, matte metal or trim. */
    paint: readonly string[];
    glass: Readonly<Record<GlassZone, readonly string[]>>;
    /** Licence plates: blank material from the pipeline, kept named (tenant name later). */
    plate: readonly string[];
  };
  /**
   * PPF coverage = paint meshes ahead of a plane (object space, along `forward`).
   * partial-front: 0.5 m behind the hood's front edge. full-front: fender/door seam.
   */
  ppf: Readonly<Record<ClippedPpfPackage, { from: number }>>;
  /** Brand marks (logos, badges, model text): removed by the pipeline (white-label, D1). */
  hidden: readonly string[];
}
