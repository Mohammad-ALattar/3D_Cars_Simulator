import { subscribeWithSelector } from 'zustand/middleware';
import { createStore, type StoreApi } from 'zustand/vanilla';

import {
  type Configuration,
  type PaintFinish,
  type PpfAddon,
  type PpfFinish,
  type PpfPackage,
  type ServiceId,
  type VehicleId,
  type Vlt,
} from '@/config/domain';
import { type LeadFormValues } from '@/lib/leads/schema';

/** PLAN §6.1 stepper. */
export const STEPS = ['vehicle', 'paint', 'ppf', 'tint', 'summary', 'contact', 'success'] as const;
export type Step = (typeof STEPS)[number];

export type ShadedZone = 'windshield' | 'frontSide' | 'rearSide' | 'rearWindshield';

/** Hero-only effects (see ConfiguratorState.heroFx). Normalised values; the engine maps them. */
export interface HeroFx {
  /** Camera offsets from the preset: azimuth and polar in radians, zoom as a distance factor. */
  orbit: { azimuth: number; polar: number; zoom: number };
  /** Paint wipe, front to back, from the configured paint to `hex`; `t` 0–1. */
  wipe: { t: number; hex: string } | null;
  /** Accent sheen over the PPF region: band `t` 0–1 front to film edge; `glow` 0–1 region + edge. */
  sheen: { t: number; glow: number; hex: string } | null;
  /** Interior light 0–1 (only with the Viewer `hero` prop). */
  cabin: number;
}

export interface ConfiguratorState {
  config: Configuration;
  step: Step;
  /**
   * Marketing-hero scene effects (scroll-driven camera, paint wipe, PPF sheen, cabin light). Always
   * null in the configurator. Applied by the engine without React renders.
   */
  heroFx: HeroFx | null;
  setHeroFx(fx: HeroFx | null): void;
  /** True once the first vehicle has been drawn (poster crossfade, prefetch timing). */
  viewerReady: boolean;
  setViewerReady(): void;
  /** Contact form values while the visitor moves between steps. Memory only, never in the URL. */
  contactDraft: LeadFormValues | null;
  setContactDraft(values: LeadFormValues | null): void;
  setVehicle(vehicle: VehicleId): void;
  setPaint(id: string): void;
  setCustomPaint(hex: string, finish: PaintFinish): void;
  setPpfPackage(pkg: PpfPackage): void;
  setPpfFinish(finish: PpfFinish): void;
  toggleAddon(addon: PpfAddon): void;
  setTintProduct(productId: string | null): void;
  setVlt(zone: ShadedZone, vlt: Vlt | null): void;
  setSunroof(value: Vlt | null | 'follow-rear'): void;
  setVisorStrip(on: boolean): void;
  /** Adds the service (or changes its tier); `null` removes it. */
  setService(id: ServiceId, tier: string | undefined | null): void;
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
 * Values are assumed valid for the tenant's catalog (the UI only offers catalog options; URLs are
 * validated in url.ts).
 */
export function createConfiguratorStore(initial: Configuration, step: Step = 'vehicle') {
  return createStore<ConfiguratorState>()(
    subscribeWithSelector((set) => {
      const patch = (fn: (c: Configuration) => Configuration) =>
        set((s) => ({ config: fn(s.config) }));
      return {
        config: initial,
        step,
        heroFx: null,
        setHeroFx: (heroFx) => set({ heroFx }),
        viewerReady: false,
        setViewerReady: () => set({ viewerReady: true }),
        contactDraft: null,
        setContactDraft: (values) => set({ contactDraft: values }),
        setVehicle: (vehicle) => patch((c) => ({ ...c, vehicle })),
        setPaint: (id) => patch((c) => ({ ...c, paint: { id } })),
        setCustomPaint: (hex, finish) =>
          patch((c) => ({ ...c, paint: { custom: true, hex, finish } })),
        setPpfPackage: (pkg) => patch((c) => ({ ...c, ppf: { ...c.ppf, package: pkg } })),
        setPpfFinish: (finish) => patch((c) => ({ ...c, ppf: { ...c.ppf, finish } })),
        toggleAddon: (addon) =>
          patch((c) => ({
            ...c,
            ppf: {
              ...c.ppf,
              addons: c.ppf.addons.includes(addon)
                ? c.ppf.addons.filter((a) => a !== addon)
                : [...c.ppf.addons, addon],
            },
          })),
        setTintProduct: (productId) => patch((c) => ({ ...c, tint: { ...c.tint, productId } })),
        setVlt: (zone, vlt) => patch((c) => ({ ...c, tint: { ...c.tint, [zone]: vlt } })),
        setSunroof: (value) => patch((c) => ({ ...c, tint: { ...c.tint, sunroof: value } })),
        setVisorStrip: (on) => patch((c) => ({ ...c, tint: { ...c.tint, visorStrip: on } })),
        setService: (id, tier) =>
          patch((c) => {
            const rest = c.services.filter((s) => s.id !== id);
            if (tier === null) return { ...c, services: rest };
            return { ...c, services: [...rest, tier ? { id, tier } : { id }] };
          }),
        setStep: (next) => set({ step: next }),
        replace: (config, next) => set((s) => ({ config, step: next ?? s.step })),
      };
    }),
  ) as ConfiguratorStore;
}
