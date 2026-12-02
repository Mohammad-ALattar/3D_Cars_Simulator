'use client';

import dynamic from 'next/dynamic';

import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { ConfiguratorProvider } from '@/features/configurator/context';

import { HeroProvider, useHeroViewer } from './HeroScene';
import { heroStateAt } from './story';

const Viewer = dynamic(() => import('@/features/configurator/viewer'), { ssr: false });

function StillViewer() {
  return <Viewer catalog={DEFAULT_CATALOG} {...useHeroViewer()} />;
}

/** The hero frozen at scroll progress `p` (build-time stills only; see stills.ts). */
export function HeroStill({ p }: { p: number }) {
  const state = heroStateAt(p);
  return (
    <ConfiguratorProvider initial={state.config}>
      <HeroProvider fx={state.fx}>
        <StillViewer />
      </HeroProvider>
    </ConfiguratorProvider>
  );
}
