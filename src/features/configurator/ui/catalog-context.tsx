'use client';

import { createContext, useContext, type ReactNode } from 'react';

import { type TenantCatalog } from '@/features/catalog/types';

interface ConfiguratorEnv {
  catalog: TenantCatalog;
  /** Public Turnstile site key (rendered by the server from env). */
  turnstileSiteKey: string;
}

const EnvContext = createContext<ConfiguratorEnv | null>(null);

export function CatalogProvider({
  catalog,
  turnstileSiteKey,
  children,
}: ConfiguratorEnv & { children: ReactNode }) {
  return (
    <EnvContext.Provider value={{ catalog, turnstileSiteKey }}>{children}</EnvContext.Provider>
  );
}

function useEnv(): ConfiguratorEnv {
  const env = useContext(EnvContext);
  if (!env) throw new Error('Configurator UI must be used inside <CatalogProvider>');
  return env;
}

/** The tenant's resolved catalog (defaults + overrides), read-only. */
export const useCatalog = () => useEnv().catalog;
export const useTurnstileSiteKey = () => useEnv().turnstileSiteKey;
