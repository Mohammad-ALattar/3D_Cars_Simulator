'use client';

import { useEffect } from 'react';

import { type Configuration } from '@/config/domain';

import { useConfiguratorStore } from './context';
import { STEPS, type Step } from './store';
import { configurationFromParams, configurationToParams, type CatalogOptions } from './url';

const STEP_KEY = 'step';
const REPLACE_DELAY_MS = 200;

const toQuery = (config: Configuration, step: Step) => {
  const params = configurationToParams(config);
  params.set(STEP_KEY, step);
  return `?${params.toString()}`;
};

export const stepFromParams = (params: URLSearchParams, fallback: Step): Step => {
  const value = params.get(STEP_KEY);
  return (STEPS as readonly string[]).includes(value ?? '') ? (value as Step) : fallback;
};

/**
 * Keeps the URL in sync with the store (PLAN §6.1). Step changes push a history entry so
 * back/forward moves between steps; option changes replace the current entry (debounced, so a
 * slider drag doesn't flood history). popstate restores the configuration from the URL.
 * Uses history.* directly: no Next navigation, no server round-trip.
 */
export function useUrlSync(defaults: Configuration, catalog: CatalogOptions) {
  const store = useConfiguratorStore();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let restoring = false;

    const unsubStep = store.subscribe(
      (s) => s.step,
      (step) => {
        if (restoring) return;
        clearTimeout(timer);
        window.history.pushState(null, '', toQuery(store.getState().config, step));
      },
    );
    const unsubConfig = store.subscribe(
      (s) => s.config,
      (config) => {
        if (restoring) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          window.history.replaceState(null, '', toQuery(config, store.getState().step));
        }, REPLACE_DELAY_MS);
      },
    );
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      restoring = true;
      store
        .getState()
        .replace(
          configurationFromParams(params, defaults, catalog),
          stepFromParams(params, store.getState().step),
        );
      restoring = false;
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      clearTimeout(timer);
      unsubStep();
      unsubConfig();
      window.removeEventListener('popstate', onPopState);
    };
  }, [store, defaults, catalog]);
}
