import { type VehicleConfig } from './types';

/**
 * Coupe. PPF planes measured in object space along -z (scripts/assets/measure, 2026-11-28):
 * hood front edge 2.318 → partial-front 1.818; windshield base 0.826 = fender/door seam.
 */
export const coupe = {
  id: 'coupe',
  label: 'Coupe',
  source: 'legacy/public/Car.glb',
  modelUrl: '/models/coupe.v1.glb',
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
} as const satisfies VehicleConfig;
