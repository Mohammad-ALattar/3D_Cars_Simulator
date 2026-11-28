import { type VehicleConfig } from '@/features/vehicles';

/** PLAN §9 budgets, enforced by the build and by tests/unit/vehicle-registry.test.ts. */
export const BUDGET = {
  maxBytes: 4.5e6,
  /** Each primitive is one draw call (double-sided transparent ones are two; still well under 120). */
  maxPrimitives: 120,
} as const;

/** Meshes that must survive the build named and unjoined. */
export function registryNames(vehicle: VehicleConfig): string[] {
  return [
    ...vehicle.zones.paint,
    ...Object.values(vehicle.zones.glass).flat(),
    ...vehicle.zones.plate,
  ];
}
