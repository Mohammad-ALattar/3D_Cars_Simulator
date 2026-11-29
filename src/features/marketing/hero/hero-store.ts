import { createContext, useContext } from 'react';
import { subscribeWithSelector } from 'zustand/middleware';
import { createStore, type StoreApi } from 'zustand/vanilla';

import { type VehicleConfig } from '@/features/vehicles';

/** Hero-only scene effects (normalised); the hero scene components map them to the scene. */
export interface HeroFx {
  /** Camera offsets from the overview preset: azimuth and polar in radians, zoom as a factor. */
  orbit: { azimuth: number; polar: number; zoom: number };
  /** Paint wipe, nose to tail, from the configured paint to `hex`; `t` 0–1. */
  wipe: { t: number; hex: string } | null;
  /** Accent sheen over the PPF region: band `t` 0–1 nose to film edge; `glow` 0–1. */
  sheen: { t: number; glow: number; hex: string } | null;
  /** Interior light 0–1. */
  cabin: number;
}

export const NO_FX: HeroFx = {
  orbit: { azimuth: 0, polar: 0, zoom: 1 },
  wipe: null,
  sheen: null,
  cabin: 0,
};

/** The bound vehicle as the hero sees it (model space = world space: the root is untransformed). */
export interface HeroModel {
  vehicle: VehicleConfig;
  center: [number, number, number];
  size: [number, number, number];
  /** Extent along the vehicle's forward axis: [rear, front]. */
  along: [number, number];
}

export interface HeroState {
  fx: HeroFx;
  model: HeroModel | null;
  setFx(fx: HeroFx): void;
  setModel(model: HeroModel): void;
}

export type HeroStore = StoreApi<HeroState>;

export function createHeroStore(fx: HeroFx = NO_FX) {
  return createStore<HeroState>()(
    subscribeWithSelector((set) => ({
      fx,
      model: null,
      setFx: (next) => set({ fx: next }),
      setModel: (model) => set({ model }),
    })),
  );
}

export const HeroStoreContext = createContext<ReturnType<typeof createHeroStore> | null>(null);

export function useHeroStore() {
  const store = useContext(HeroStoreContext);
  if (!store) throw new Error('useHeroStore must be used inside <HeroProvider>');
  return store;
}
