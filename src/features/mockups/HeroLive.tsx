'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { ConfiguratorProvider, useConfiguratorStore } from '@/features/configurator/state/context';
import { cn } from '@/lib/utils';

import { useHeroStore } from '@/features/marketing/hero/hero-store';
import { HeroProvider, useHeroViewer } from '@/features/marketing/hero/HeroScene';
import { BASE_CONFIG, heroStateAt, STORY } from '@/features/marketing/hero/story';
import { PLATFORM_ACCENT } from './tokens';
import { MockViewer, StoryFrame } from './StoryFrame';

const REDUCED = '(prefers-reduced-motion: reduce)';
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

/**
 * Scroll-driven hero prototype (PLAN §7): one sticky canvas; scroll progress (0–1) drives camera
 * orbit → paint → PPF → tint → CTA through the configurator store. With prefers-reduced-motion the
 * same story is a static sequence of frames (no scrubbing, no camera motion).
 */
export function HeroLive({
  headline,
  cta,
  forceReduced = false,
  heightVh = 500,
  accent = PLATFORM_ACCENT,
}: {
  headline: string;
  cta: { label: string; href: string };
  forceReduced?: boolean;
  /** Colour of the PPF coverage sheen (the page accent). */
  accent?: string;
  /** Scroll length of the sequence. */
  heightVh?: number;
}) {
  const prefersReduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  if (forceReduced || prefersReduced) return <HeroStatic headline={headline} cta={cta} />;
  return (
    <ConfiguratorProvider initial={BASE_CONFIG}>
      <HeroProvider>
        <HeroScroll headline={headline} cta={cta} heightVh={heightVh} accent={accent} />
      </HeroProvider>
    </ConfiguratorProvider>
  );
}

function HeroScroll({
  headline,
  cta,
  heightVh,
  accent,
}: {
  headline: string;
  cta: { label: string; href: string };
  heightVh: number;
  accent: string;
}) {
  const store = useConfiguratorStore();
  const hero = useHeroStore();
  const viewer = useHeroViewer();
  const section = useRef<HTMLElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const ctaBox = useRef<HTMLDivElement>(null);
  const skipButton = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(0);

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
      const s = store.getState();
      const key = JSON.stringify(state.config);
      if (key !== lastKey) {
        lastKey = key;
        s.replace(state.config);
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
        ctaBox.current.style.pointerEvents = state.ctaOpacity > 0.5 ? 'auto' : 'none';
      }
      // "Skip intro" gives way to the CTA at the end of the sequence.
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
  }, [store, hero, accent]);

  const skip = () => {
    const el = section.current;
    if (el) window.scrollTo({ top: el.offsetTop + el.offsetHeight - window.innerHeight });
  };

  return (
    <section
      ref={section}
      style={{ height: `${heightVh}vh` }}
      className="relative"
      data-testid="hero-live"
    >
      <div className="sticky top-0 h-dvh overflow-hidden bg-[#0b0c0e]">
        {/* Mobile: the car gets the middle band (headline above, captions below); desktop: full bleed. */}
        <div className="absolute inset-x-0 top-[17%] bottom-[27%] sm:inset-0">
          <MockViewer catalog={DEFAULT_CATALOG} {...viewer} />
        </div>
        {/* Frame 1 only: fades and shrinks as the car takes over (see heroStateAt().headline). */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-black/60 to-transparent" />
        <div
          ref={title}
          className="pointer-events-none absolute inset-x-0 top-0 origin-top-left p-6 pt-20 will-change-transform sm:p-12 sm:pt-24"
        >
          <h1
            data-testid="hero-headline"
            className="max-w-3xl font-display text-[1.75rem] leading-[1.1] text-balance text-white sm:text-6xl sm:leading-[1.05]"
          >
            {headline}
          </h1>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
        <ol className="pointer-events-none absolute right-6 bottom-28 left-6 sm:right-auto sm:bottom-24 sm:left-12">
          {STORY.map((f, i) => (
            <li
              key={f.id}
              aria-hidden={i !== index}
              className={cn(
                'absolute bottom-0 w-full transition-opacity duration-300 motion-reduce:transition-none sm:w-[30rem]',
                i === index ? 'opacity-100' : 'opacity-0',
              )}
            >
              <p className="text-xs font-semibold tracking-[0.18em] text-white/80 uppercase">
                {String(i + 1).padStart(2, '0')} / {String(STORY.length).padStart(2, '0')}
              </p>
              <p className="mt-1 font-display text-2xl text-white sm:text-3xl">{f.title}</p>
              <p className="mt-2 text-sm text-white/90 sm:text-base">{f.body}</p>
            </li>
          ))}
        </ol>
        <div
          ref={ctaBox}
          className="absolute inset-x-0 bottom-10 flex justify-center"
          style={{ opacity: 0, pointerEvents: 'none' }}
        >
          <Link
            href={cta.href}
            className="rounded-full bg-primary px-7 py-3 text-sm font-medium text-primary-foreground shadow-lg"
          >
            {cta.label}
          </Link>
        </div>
        <button
          type="button"
          ref={skipButton}
          onClick={skip}
          data-testid="hero-skip"
          className="absolute right-10 bottom-4 rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-xs text-white/80 backdrop-blur hover:text-white"
        >
          Skip intro
        </button>
        <div
          aria-hidden
          className="absolute right-4 bottom-4 h-24 w-1 overflow-hidden rounded-full bg-white/15"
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

/** Reduced-motion hero: the storyboard as a static sequence (no scroll scrub, no camera motion). */
export function HeroStatic({
  headline,
  cta,
}: {
  headline: string;
  cta: { label: string; href: string };
}) {
  return (
    <section className="bg-[#0b0c0e] px-6 py-16 sm:px-12" data-testid="hero-static">
      <h1 className="max-w-3xl font-display text-[1.75rem] leading-[1.1] text-balance text-white sm:text-6xl sm:leading-[1.05]">
        {headline}
      </h1>
      <ol className="mt-10 grid gap-6 lg:grid-cols-2">
        {STORY.map((f, i) => (
          <li key={f.id} className="grid gap-3">
            <StoryFrame p={f.still} />
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-white/80 uppercase">
                {String(i + 1).padStart(2, '0')}
              </p>
              <p className="font-display text-xl text-white sm:text-2xl">{f.title}</p>
              <p className="text-sm text-white/90 sm:text-base">{f.body}</p>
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
