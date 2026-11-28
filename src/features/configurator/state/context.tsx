'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';

import { type Configuration } from '@/config/domain';

import {
  createConfiguratorStore,
  type ConfiguratorState,
  type ConfiguratorStore,
  type Step,
} from './store';

const StoreContext = createContext<ConfiguratorStore | null>(null);

export function ConfiguratorProvider({
  initial,
  step,
  children,
}: {
  initial: Configuration;
  step?: Step;
  children: ReactNode;
}) {
  // Created once per mount; later prop changes don't recreate it (URL sync owns updates).
  const [store] = useState(() => createConfiguratorStore(initial, step));
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useConfiguratorStore(): ConfiguratorStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useConfiguratorStore must be used inside <ConfiguratorProvider>');
  return store;
}

/** React-render subscription. The 3D engine uses `store.subscribe` instead (no re-render). */
export function useConfigurator<T>(selector: (state: ConfiguratorState) => T): T {
  return useStore(useConfiguratorStore(), selector);
}
