'use client';

import dynamic from 'next/dynamic';
import { type ReactNode } from 'react';

import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { ConfiguratorProvider } from '@/features/configurator/state/context';
import { HeroProvider, useHeroViewer } from '@/features/marketing/hero/HeroScene';
import { heroStateAt } from '@/features/marketing/hero/story';

// The real engine, lazily loaded exactly as on /configure.
export const MockViewer = dynamic(() => import('@/features/configurator/engine/Viewer'), {
  ssr: false,
});

function StillViewer() {
  return <MockViewer catalog={DEFAULT_CATALOG} {...useHeroViewer()} />;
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
  const state = heroStateAt(p);
  return (
    <ConfiguratorProvider initial={state.config}>
      <HeroProvider fx={state.fx}>
        <div
          className={className ?? 'relative aspect-[16/10] overflow-hidden rounded-xl bg-[#0b0c0e]'}
        >
          <div className="pointer-events-none absolute inset-0">
            <StillViewer />
          </div>
          {overlay}
        </div>
      </HeroProvider>
    </ConfiguratorProvider>
  );
}
