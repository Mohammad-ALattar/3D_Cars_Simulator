import { type VehicleConfig } from './types';

/**
 * Coupe. PPF planes measured in object space along -z (scripts/assets/measure, 2026-11-28):
 * hood front edge 2.318 → partial-front 1.818; windshield base 0.826 = fender/door seam.
 */
export const coupe = {
  id: 'coupe',
  label: 'Coupe',
  source: 'legacy/public/Car.glb',
  modelUrl: '/models/coupe.v4.glb',
  forward: [0, 0, -1],
  zones: {
    paint: ['Body', 'PPF-1', 'PPF-2'],
    glass: {
      windshield: ['Glass_Front'],
      frontSide: ['Glass_Side_Front'],
      rearSide: ['Glass_Side_back'],
      rearWindshield: ['Glass_Back'],
      sunroof: [],
    },
    plate: ['License_Plate'],
  },
  ppf: {
    'partial-front': { from: 1.818 },
    'full-front': { from: 0.826 },
  },
  hidden: [
    'Engine__Aston_Martin_DB11_Signature',
    'Engine__Badge',
    'Engine__Stickers',
    'Interior__Badge',
    'Interior__Stickers',
    'Wheel-1__Badge001',
    'Wheel-2__Badge',
    'Wheel-3__Badge001',
    'Wheel-4__Badge',
  ],
  // v2: brand marks baked into textures (checked with UV-usage overlays and close-up renders).
  // The grille atlas also holds a badge, but no triangle samples it, so it never renders.
  textureEdits: [
    {
      reason: 'tyre brand lettering on the sidewall ring',
      materials: ['Tire_Sidewall', 'Tire_Sidewall.001'],
      slot: 'baseColor',
      region: { kind: 'annulus', cu: 0.5, cv: 0.5, r0: 0.36, r1: 0.5 },
      fill: { kind: 'radial-median' },
    },
    {
      reason: 'brand lettering on the brake calipers (visible through the spokes)',
      materials: ['Chassis'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.47, v0: 0.25, u1: 0.655, v1: 0.305 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'model name on the dashboard screen (driver-seat view)',
      materials: ['Screen'],
      slot: 'emissive',
      region: { kind: 'rect', u0: 0, v0: 0, u1: 1, v1: 1 },
      fill: { kind: 'color', hex: '#000000' },
    },
  ],
  // v4: caps for textures larger than their on-screen use (PLAN §9). Gauges and tyre sidewalls stay
  // full size: the driver's-seat view (Phase 4) puts the gauges in front of the camera.
  textureCaps: [
    {
      reason: 'engine bay, hidden under the closed bonnet',
      materials: ['Misc'],
      slot: 'baseColor',
      maxSize: 256,
    },
    {
      reason: "seat leather grain; 256 looked flat from the driver's seat",
      materials: ['Leather'],
      slot: 'baseColor',
      maxSize: 512,
    },
    {
      reason: 'chassis atlas, only the brake calipers sample it',
      materials: ['Chassis'],
      slot: 'baseColor',
      maxSize: 512,
    },
  ],
} as const satisfies VehicleConfig;
