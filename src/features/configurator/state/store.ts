import { subscribeWithSelector } from 'zustand/middleware';
import { createStore, type StoreApi } from 'zustand/vanilla';

import {
  type Configuration,
  type PpfFinish,
  type PpfKit,
  type TintFilm,
  type VehicleId,
  type Vlt,
} from '@/config/domain';
import { type GlassZone } from '@/features/vehicles/types';

/** PLAN §6.1 stepper. */
export const STEPS = ['vehicle', 'paint', 'ppf', 'tint', 'summary', 'contact', 'success'] as const;
export type Step = (typeof STEPS)[number];

export interface ConfiguratorState {
  config: Configuration;
  step: Step;
  setVehicle(vehicle: VehicleId): void;
  setPaint(paint: string): void;
  setPpfKit(kit: PpfKit): void;
  setPpfFinish(finish: PpfFinish): void;
  setFilm(film: TintFilm): void;
  setVlt(zone: GlassZone, vlt: Vlt): void;
  setStep(step: Step): void;
  /** Replaces the whole configuration (URL back/forward). */
  replace(config: Configuration, step?: Step): void;
}

export type ConfiguratorStore = StoreApi<ConfiguratorState> & {
  subscribe: {
    (listener: (state: ConfiguratorState, prev: ConfiguratorState) => void): () => void;
    <U>(
      selector: (state: ConfiguratorState) => U,
      listener: (value: U, prev: U) => void,
      options?: { equalityFn?: (a: U, b: U) => boolean; fireImmediately?: boolean },
    ): () => void;
  };
};

/**
 * One store per configurator mount (not a module singleton: SSR-safe, and each tenant page starts
 * clean). `subscribeWithSelector` lets the 3D engine react to changes outside React render, so a
 * slider drag updates a uniform and calls invalidate() without re-rendering components (PLAN §3).
 */
export function createConfiguratorStore(initial: Configuration, step: Step = 'vehicle') {
  return createStore<ConfiguratorState>()(
    subscribeWithSelector((set) => ({
      config: initial,
      step,
      setVehicle: (vehicle) => set((s) => ({ config: { ...s.config, vehicle } })),
      setPaint: (paint) => set((s) => ({ config: { ...s.config, paint } })),
      setPpfKit: (kit) => set((s) => ({ config: { ...s.config, ppf: { ...s.config.ppf, kit } } })),
      setPpfFinish: (finish) =>
        set((s) => ({ config: { ...s.config, ppf: { ...s.config.ppf, finish } } })),
      setFilm: (film) =>
        set((s) => ({ config: { ...s.config, tint: { ...s.config.tint, film } } })),
      setVlt: (zone, vlt) =>
        set((s) => ({ config: { ...s.config, tint: { ...s.config.tint, [zone]: vlt } } })),
      setStep: (next) => set({ step: next }),
      replace: (config, next) => set((s) => ({ config, step: next ?? s.step })),
    })),
  ) as ConfiguratorStore;
}
