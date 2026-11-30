'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { preload } from 'react-dom';

import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { STUDIO_ENV_URL } from '@/features/configurator';
import { whenIdle } from '@/features/configurator/prefetch';
import {
  ConfiguratorProvider,
  useConfigurator,
  useConfiguratorStore,
} from '@/features/configurator/context';
import { VEHICLES } from '@/features/vehicles';
import { useNearViewport, useWebglSlot } from '@/lib/webgl-slot';
import { cn } from '@/lib/utils';

import { PLATFORM_ACCENT } from '../brand';
import { useHeroStore } from './hero-store';
import { HeroProvider, useHeroViewer } from './HeroScene';
import { HERO_INTERACTIVE_MARK } from './marks';
import { heroStillUrl } from './stills';
import { BASE_CONFIG, heroStateAt, STORY, type StoryFrameId } from './story';

const Viewer = dynamic(() => import('@/features/configurator/viewer'), { ssr: false });

/** Upper bound for waiting on an idle moment before starting the 3D hero. */
const START_3D_TIMEOUT_MS = 2000;

// eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- STORY is a non-empty literal
const FIRST_STILL_ID = STORY[0]!.id;

const REDUCED = '(prefers-reduced-motion: reduce)';
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

export interface ScrollHeroProps {
  headline: string;
  cta: { label: string; href: string };
  skipLabel: string;
  /** Storyboard captions, per frame (marketing messages `hero.frames`). */
  frames: Record<StoryFrameId, { title: string; body: string }>;
  /** Accent of the PPF coverage sheen. */
  accent?: string;
}

/**
 * Platform hero (PLAN §7): one sticky canvas; scroll progress drives orbit → paint → PPF → tint →
 * CTA. Poster first: the server HTML has the poster (the hero's own first frame, baked), headline
 * and first caption; the 3D viewer starts when the browser is idle and crossfades in on its first
 * frame. With prefers-reduced-motion it is a static sequence of baked frames, with no WebGL.
 */
export function ScrollHero(props: ScrollHeroProps) {
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  if (reduced) return <StaticHero {...props} />;
  return (
    <ConfiguratorProvider initial={BASE_CONFIG}>
      <HeroProvider>
        <ScrollHeroInner {...props} />
      </HeroProvider>
    </ConfiguratorProvider>
  );
}

function HeroViewer({ maxDpr }: { maxDpr: number }) {
  return <Viewer catalog={DEFAULT_CATALOG} maxDpr={maxDpr} {...useHeroViewer()} />;
}

function ScrollHeroInner({
  headline,
  cta,
  skipLabel,
  frames,
  accent = PLATFORM_ACCENT,
}: ScrollHeroProps) {
  const store = useConfiguratorStore();
  const hero = useHeroStore();
  const ready = useConfigurator((s) => s.viewerReady);
  const { ref: section, near } = useNearViewport<HTMLElement>('0px');
  const title = useRef<HTMLDivElement>(null);
  const ctaBox = useRef<HTMLDivElement>(null);
  const skipButton = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(0);

  // Downloads first (low priority: the poster and CSS go first), WebGL work when idle.
  preload(VEHICLES[BASE_CONFIG.vehicle].modelUrl, {
    as: 'fetch',
    crossOrigin: 'anonymous',
    fetchPriority: 'low',
  });
  preload(STUDIO_ENV_URL, { as: 'fetch', crossOrigin: 'anonymous', fetchPriority: 'low' });
  const [start3d, setStart3d] = useState(false);
  useEffect(() => whenIdle(() => setStart3d(true), START_3D_TIMEOUT_MS), []);
  const [maxDpr] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches ? 1.5 : 2,
  );

  // One canvas per page: the hero holds the slot only while it is on screen.
  const { mounted, container } = useWebglSlot('hero', near && start3d);
  useEffect(() => {
    // A remounted viewer crossfades in again on its own first frame.
    if (!mounted) store.setState({ viewerReady: false });
  }, [mounted, store]);
  useEffect(() => {
    if (ready && performance.getEntriesByName(HERO_INTERACTIVE_MARK).length === 0)
      performance.mark(HERO_INTERACTIVE_MARK);
  }, [ready]);

  useEffect(() => {
    let frame = 0;
    let lastKey = '';
    const update = () => {
      frame = 0;
      const el = section.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const travel = rect.height - window.innerHeight;
      const p = travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 0;
      const state = heroStateAt(p, accent);
      const key = JSON.stringify(state.config);
      if (key !== lastKey) {
        lastKey = key;
        store.getState().replace(state.config);
      }
      hero.getState().setFx(state.fx);
      // Style writes, not React state: no re-render per scroll frame.
      if (title.current) {
        const h = state.headline;
        title.current.style.opacity = String(h);
        title.current.style.transform = `translateY(${(1 - h) * -24}px) scale(${0.92 + 0.08 * h})`;
        title.current.style.visibility = h === 0 ? 'hidden' : 'visible';
      }
      if (ctaBox.current) {
        ctaBox.current.style.opacity = String(state.ctaOpacity);
        ctaBox.current.inert = state.ctaOpacity <= 0.5;
      }
      if (skipButton.current) skipButton.current.hidden = state.ctaOpacity > 0;
      setIndex(state.index); // bails out while the frame is unchanged
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [store, hero, accent, section]);

  const skip = () => {
    const el = section.current;
    if (el) window.scrollTo({ top: el.offsetTop + el.offsetHeight - window.innerHeight });
  };

  return (
    <section
      ref={section}
      aria-label={headline}
      className="relative h-[300vh] sm:h-[400vh]"
      data-testid="hero-live"
    >
      <div className="sticky top-0 h-dvh overflow-hidden bg-studio">
        <button
          ref={skipButton}
          type="button"
          onClick={skip}
          data-testid="hero-skip"
          className="absolute end-10 bottom-4 z-10 rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-xs text-white/80 backdrop-blur hover:text-white"
        >
          {skipLabel}
        </button>
        {/* Phones: the car gets the middle band (headline above, captions below); desktop: full bleed. */}
        <div className="absolute inset-x-0 top-[17%] bottom-[27%] sm:inset-0">
          <picture
            className={cn(
              'pointer-events-none absolute inset-0 transition-opacity duration-500',
              ready && mounted ? 'opacity-0' : 'opacity-100',
            )}
          >
            <source media="(min-width: 640px)" srcSet={heroStillUrl(FIRST_STILL_ID, 'desktop')} />
            <img
              src={heroStillUrl(FIRST_STILL_ID, 'mobile')}
              alt=""
              fetchPriority="high"
              className="size-full object-cover"
              data-testid="hero-poster"
            />
          </picture>
          <div
            ref={container}
            className={cn(
              'absolute inset-0 transition-opacity duration-500',
              ready && mounted ? 'opacity-100' : 'opacity-0',
            )}
          >
            {mounted && <HeroViewer maxDpr={maxDpr} />}
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-black/60 to-transparent" />
        {/* Frame 1 only: fades and shrinks as the car takes over (heroStateAt().headline). */}
        <div
          ref={title}
          className="pointer-events-none absolute inset-x-0 top-0 origin-top-left p-6 pt-20 will-change-transform sm:p-12 sm:pt-24 rtl:origin-top-right"
        >
          <h1 className="max-w-3xl font-display text-[1.75rem] leading-[1.1] text-balance text-white sm:text-6xl sm:leading-[1.05]">
            {headline}
          </h1>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
        <ol
          aria-live="polite"
          className="pointer-events-none absolute start-6 end-6 bottom-28 sm:start-12 sm:end-auto sm:bottom-24"
        >
          {STORY.map((f, i) => (
            <li
              key={f.id}
              aria-hidden={i !== index}
              className={cn(
                'absolute bottom-0 w-full transition-opacity duration-300 sm:w-[30rem]',
                i === index ? 'opacity-100' : 'opacity-0',
              )}
            >
              <p className="text-xs font-semibold tracking-[0.18em] text-white/80 uppercase">
                {String(i + 1).padStart(2, '0')} / {String(STORY.length).padStart(2, '0')}
              </p>
              <p className="mt-1 font-display text-2xl text-white sm:text-3xl">
                {frames[f.id].title}
              </p>
              <p className="mt-2 text-sm text-white/90 sm:text-base">{frames[f.id].body}</p>
            </li>
          ))}
        </ol>
        <div
          ref={ctaBox}
          className="absolute inset-x-0 bottom-10 flex justify-center opacity-0"
          inert
        >
          <Link
            href={cta.href}
            className="rounded-full bg-primary px-7 py-3 text-sm font-medium text-primary-foreground shadow-lg"
          >
            {cta.label}
          </Link>
        </div>
        <div
          aria-hidden
          className="absolute end-4 bottom-4 h-24 w-1 overflow-hidden rounded-full bg-white/15"
        >
          <div
            className="w-full rounded-full bg-primary"
            style={{ height: `${((index + 1) / STORY.length) * 100}%` }}
          />
        </div>
      </div>
    </section>
  );
}

/** Reduced motion: the story as baked frames, no scrubbing, no camera motion, no WebGL. */
export function StaticHero({ headline, cta, frames }: ScrollHeroProps) {
  return (
    <section
      aria-label={headline}
      className="bg-studio px-6 pt-24 pb-16 sm:px-12"
      data-testid="hero-static"
    >
      <h1 className="max-w-3xl font-display text-[1.75rem] leading-[1.1] text-balance text-white sm:text-6xl sm:leading-[1.05]">
        {headline}
      </h1>
      <ol className="mt-10 grid gap-8 lg:grid-cols-2">
        {STORY.map((f, i) => (
          <li key={f.id} className="grid gap-3">
            <picture className="block aspect-[16/10] overflow-hidden rounded-xl bg-studio">
              <source media="(min-width: 640px)" srcSet={heroStillUrl(f.id, 'desktop')} />
              <img
                src={heroStillUrl(f.id, 'mobile')}
                alt=""
                loading={i === 0 ? 'eager' : 'lazy'}
                className="size-full object-cover"
              />
            </picture>
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-white/80 uppercase">
                {String(i + 1).padStart(2, '0')}
              </p>
              <p className="font-display text-xl text-white sm:text-2xl">{frames[f.id].title}</p>
              <p className="text-sm text-white/90 sm:text-base">{frames[f.id].body}</p>
            </div>
          </li>
        ))}
      </ol>
      <Link
        href={cta.href}
        className="mt-10 inline-flex rounded-full bg-primary px-7 py-3 text-sm font-medium text-primary-foreground"
      >
        {cta.label}
      </Link>
    </section>
  );
}
