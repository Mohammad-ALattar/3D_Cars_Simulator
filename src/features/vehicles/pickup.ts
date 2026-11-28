import { type VehicleConfig } from './types';

const PLATE_PARTS = ['white', 'black', 'blue', 'yellow'] as const;

/**
 * Pickup. PPF planes measured in object space along -z (2026-11-28):
 * hood front edge 2.821 → partial-front 2.321. The windshield glass runs 0.28 m under the hood, so the
 * fender/door seam is at 1.812 - 0.28 = 1.532 (checked visually).
 * `window_top` is the sunroof (its own zone; by default it follows the rear-side tint).
 */
export const pickup = {
  id: 'pickup',
  label: 'Pickup',
  source: 'legacy/public/GMC_Sierra_(Mk5f)_1500_CrewCab_ShortBox_2022-LP2.glb',
  modelUrl: '/models/pickup.v3.glb',
  forward: [0, 0, -1],
  zones: {
    paint: [
      'body_front_door',
      'body_front_wing',
      'PPF-1__carpaint',
      'body_part6',
      'body_part7',
      'body_rear_door',
      'body_roof',
      'body_trunk',
      'bumper_r',
      'detail_antenna_part',
      'detail_parktronic',
      'detail_parktronic_rear',
      'PPF-2',
      'PPF-3',
    ],
    glass: {
      windshield: ['window_front'],
      frontSide: ['window_side_front'],
      rearSide: ['window_side_rear'],
      rearWindshield: ['window_rear'],
      sunroof: ['window_top'],
    },
    plate: ['LicPlate01', 'LicPlate02'].flatMap((p) =>
      PLATE_PARTS.map((c) => `${p}__LicPlate_${c}`),
    ),
  },
  ppf: {
    'partial-front': { from: 2.321 },
    'full-front': { from: 1.532 },
  },
  hidden: [
    'logo_front',
    'logo_front_part',
    'logo_rear',
    'logo_rear_part',
    'logo_rear_DENAIL_text',
    'logo_rear_SIERRA_text',
    'logo_side02',
    'logo_side_gmc_text',
    'logo_side_SIERRA_text',
    'trunk_logo',
    'light_rear_reflector_logo',
    // v2: brand lettering on the four wheel centre caps.
    'wheel_part',
    'wheel_part19',
    'wheel_part30',
    'wheel_part41',
  ],
} as const satisfies VehicleConfig;
