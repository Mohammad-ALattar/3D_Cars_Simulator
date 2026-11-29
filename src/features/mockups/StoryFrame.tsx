'use client';

import dynamic from 'next/dynamic';
import { useLayoutEffect, type ReactNode } from 'react';

import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { ConfiguratorProvider, useConfiguratorStore } from '@/features/configurator/state/context';

import { heroStateAt } from './story';

// The real engine, lazily loaded exactly as on /configure.
export const MockViewer = dynamic(() => import('@/features/configurator/engine/Viewer'), {
  ssr: false,
});

/** Writes a fixed hero state before the engine mounts (the engine reads it on first placement). */
function StillState({ p }: { p: number }) {
  const store = useConfiguratorStore();
  useLayoutEffect(() => {
    const state = heroStateAt(p);
    store.getState().replace(state.config);
    store.getState().setHeroFx(state.fx);
  }, [store, p]);
  return null;
}

/** One live, non-interactive frame of the hero at scroll progress `p` (storyboard, reduced motion). */
export function StoryFrame({
  p,
  overlay,
  className,
}: {
  p: number;
  overlay?: ReactNode;
  className?: string;
}) {
  return (
    <ConfiguratorProvider initial={heroStateAt(p).config}>
      <StillState p={p} />
      <div
        className={className ?? 'relative aspect-[16/10] overflow-hidden rounded-xl bg-[#0b0c0e]'}
      >
        <div className="pointer-events-none absolute inset-0">
          <MockViewer catalog={DEFAULT_CATALOG} preset="overview" hero />
        </div>
        {overlay}
      </div>
    </ConfiguratorProvider>
  );
}
