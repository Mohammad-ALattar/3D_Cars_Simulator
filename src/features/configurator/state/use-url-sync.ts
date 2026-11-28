'use client';

import { useEffect } from 'react';

import { type Configuration } from '@/config/domain';
import { type TenantCatalog } from '@/features/catalog/types';

import { useConfiguratorStore } from './context';
import { type Step } from './store';
import { configurationFromParams, configurationToParams, STEP_KEY, stepFromParams } from './url';

const REPLACE_DELAY_MS = 200;

/** Tool params that are not part of the configuration but must survive URL updates. */
const KEPT_PARAMS = ['perf', 'cam'] as const;

const toQuery = (config: Configuration, step: Step) => {
  const params = configurationToParams(config);
  params.set(STEP_KEY, step);
  const current = new URLSearchParams(window.location.search);
  for (const key of KEPT_PARAMS) {
    const value = current.get(key);
    if (value !== null) params.set(key, value);
  }
  return `?${params.toString()}`;
};

/**
 * Keeps the URL in sync with the store (PLAN §6.1). Step changes push a history entry so
 * back/forward moves between steps; option changes replace the current entry (debounced, so a
 * slider drag doesn't flood history). popstate restores the configuration from the URL.
 * Uses history.* directly: no Next navigation, no server round-trip.
 */
export function useUrlSync(defaults: Configuration, catalog: TenantCatalog) {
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
