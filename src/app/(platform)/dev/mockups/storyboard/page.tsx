import { STORY } from '@/features/marketing/hero/story';
import { StoryFrame } from '@/features/mockups/StoryFrame';

import { devOnly } from '../dev-only';

export default function StoryboardPage() {
  devOnly();
  return (
    <main className="min-h-dvh bg-[#0b0c0e] px-6 py-12 text-white sm:px-12">
      <h1 className="font-display text-4xl">Hero storyboard</h1>
      <p className="mt-2 max-w-3xl text-white/70">
        One sticky canvas; scroll progress 0–1 drives the sequence. Live frames from the real engine
        (each frame is the live hero at the given scroll position). With{' '}
        <code>prefers-reduced-motion</code> these frames are the hero itself, as a static vertical
        sequence (see /dev/mockups/hero-live?motion=reduce).
      </p>
      <ol className="mt-10 grid gap-8 md:grid-cols-2 xl:grid-cols-3">
        {STORY.map((f, i) => (
          <li key={f.id} className="grid gap-3">
            <StoryFrame p={f.still} />
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-white/60 uppercase">
                Frame {i + 1} · scroll {Math.round(f.range[0] * 100)}–{Math.round(f.range[1] * 100)}
                %
              </p>
              <p className="mt-1 font-display text-xl">{f.title}</p>
              <p className="mt-1 text-sm text-white/80">{f.body}</p>
              <p className="mt-2 text-sm text-white/55">Motion: {f.motion}</p>
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}
