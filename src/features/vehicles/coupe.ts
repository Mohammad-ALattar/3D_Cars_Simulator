import { type VehicleConfig } from './types';

/**
 * Coupe. PPF planes measured in object space along -z (scripts/assets/measure, 2026-11-28):
 * hood front edge 2.318 → partial-front 1.818; windshield base 0.826 = fender/door seam.
 */
export const coupe = {
  id: 'coupe',
  label: 'Coupe',
  source: 'legacy/public/Car.glb',
  modelUrl: '/models/coupe.v5.glb',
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
    // v5: brand marks in atlas regions, rendered (start/stop button) or only shipped in the file.
    // Regions read off UV grids of the source atlases (scripts/assets/README.md). The model
    // author's credit in the grille atlas stays (attribution).
    {
      reason: 'brand wings on the start/stop button (driver-seat view); START/STOP/ENGINE kept',
      materials: ['Interior_Letterings_Buttons'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.755, v0: 0.066, u1: 0.972, v1: 0.123 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'model name lettering in the button atlas (not sampled, shipped in the file)',
      materials: ['Interior_Letterings_Buttons'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.015, v0: 0.035, u1: 0.33, v1: 0.13 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'brand name and wings in the button atlas (not sampled, shipped in the file)',
      materials: ['Interior_Letterings_Buttons'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.37, v0: 0, u1: 0.71, v1: 0.165 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'audio brand icon (circled b) in the button atlas',
      materials: ['Interior_Letterings_Buttons'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.91, v0: 0.49, u1: 0.99, v1: 0.553 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'audio brand icon (circled b) in the button emissive map',
      materials: ['Interior_Letterings_Buttons'],
      slot: 'emissive',
      region: { kind: 'rect', u0: 0.91, v0: 0.49, u1: 0.99, v1: 0.553 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'model name badge in the grille atlas (not sampled, shipped in the file)',
      materials: ['Grille'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.1, v0: 0.565, u1: 0.28, v1: 0.66 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'brand wings badge in the grille atlas (not sampled, shipped in the file)',
      materials: ['Grille'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0, v0: 0.745, u1: 0.385, v1: 1 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'caliper brand lettering in the engine-bay atlas (not sampled, shipped in the file)',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.095, v0: 0.02, u1: 0.245, v1: 0.14 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'brand name in the engine-bay atlas (not sampled, shipped in the file)',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.095, v0: 0.7, u1: 0.145, v1: 0.945 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'model name card in the engine-bay atlas (not sampled, shipped in the file)',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.252, v0: 0.83, u1: 0.355, v1: 0.952 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'launch-event and build-origin text (vertical) in the button atlas',
      materials: ['Interior_Letterings_Buttons'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.848, v0: 0.195, u1: 0.955, v1: 0.47 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'blue oval badges strip in the engine-bay atlas',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0, v0: 0.517, u1: 0.272, v1: 0.545 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'H emblem in the engine-bay atlas',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.21, v0: 0.495, u1: 0.252, v1: 0.517 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'stylised logo (top right) in the engine-bay atlas',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.687, v0: 0.138, u1: 0.903, v1: 0.245 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'yellow circular decal in the engine-bay atlas',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.534, v0: 0.589, u1: 0.605, v1: 0.658 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'red-white circular decal in the engine-bay atlas',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.607, v0: 0.592, u1: 0.662, v1: 0.652 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'lettering in the round cap ring in the engine-bay atlas',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.708, v0: 0.662, u1: 0.766, v1: 0.689 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'small brand wings badge (above the name card) in the engine-bay atlas',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.276, v0: 0.784, u1: 0.327, v1: 0.807 },
      fill: { kind: 'border-median' },
    },
    {
      reason: 'two rectangular labels with a brand M in the engine-bay atlas',
      materials: ['Misc'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.806, v0: 0.679, u1: 0.875, v1: 0.721 },
      fill: { kind: 'border-median' },
    },
  ],
  renameMaterials: { Aston_Martin_DB11_Signature: 'Engine_Plaque' },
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
