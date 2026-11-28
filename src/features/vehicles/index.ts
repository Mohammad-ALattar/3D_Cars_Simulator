import { type VehicleId } from '@/config/domain';

import { coupe } from './coupe';
import { pickup } from './pickup';
import { suv } from './suv';
import { type VehicleConfig } from './types';

export const VEHICLES: Readonly<Record<VehicleId, VehicleConfig>> = { coupe, suv, pickup };

export * from './types';
