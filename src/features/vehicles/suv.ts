import { type VehicleConfig } from './types';

const PLATE_PARTS = ['white', 'black', 'blue', 'yellow'] as const;

/**
 * SUV. PPF planes measured in object space along -z (2026-11-28):
 * hood front edge 2.067 → partial-front 1.567; windshield base 0.947 = fender/door seam.
 */
export const suv = {
  id: 'suv',
  label: 'SUV',
  source: 'legacy/public/Ford_Bronco_(Mk6)_(U725)_4door_Raptor_2022-LP2.glb',
  modelUrl: '/models/suv.v3.glb',
  forward: [0, 0, -1],
  zones: {
    paint: [
      'body',
      'body_part',
      'door',
      'door_handle',
      'PPF-1',
      'PPF-2',
      'steps_part_Object016001',
      'trunk',
      'trunk_part_03',
    ],
    glass: {
      windshield: ['window_front'],
      frontSide: ['window_side'],
      rearSide: [
        'windowglass_black-1',
        'windowglass_black-2',
        'windowglass_black-3',
        'windowglass_black-4',
      ],
      rearWindshield: ['window_rear'],
      sunroof: [],
    },
    plate: ['LicPlate01', 'LicPlate02'].flatMap((p) =>
      PLATE_PARTS.map((c) => `${p}__LicPlate_${c}`),
    ),
  },
  ppf: {
    'partial-front': { from: 1.567 },
    'full-front': { from: 0.947 },
  },
  // v2: + grille lettering (grill_front_part_Object001004), found in review of sheet 5.
  hidden: ['logo_raptor', 'logo_rear_02', 'grill_front_part_Object001004'],
} as const satisfies VehicleConfig;
