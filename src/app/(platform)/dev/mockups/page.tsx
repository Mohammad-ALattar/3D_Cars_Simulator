import Link from 'next/link';

import { devOnly } from './dev-only';

const PAGES = [
  ['tokens', 'Colour tokens, accent options on the hero, typography scale'],
  ['storyboard', 'Hero storyboard: 5 live frames + reduced-motion note'],
  ['hero-live', 'Live scroll-driven hero prototype (?motion=reduce for the static variant)'],
  ['platform-home', 'Platform home: section layout (?accent=cyan|blue|violet)'],
  ['tenant-home', 'Tenant home: section layout (?accent=red|amber|teal)'],
] as const;

export default function MockupsIndex() {
  devOnly();
  return (
    <main className="min-h-dvh bg-[#0b0c0e] p-10 text-white">
      <h1 className="font-display text-3xl">Design direction mockups</h1>
      <p className="mt-2 text-white/70">Development only. Phase 3 step (a), for approval.</p>
      <ul className="mt-8 grid gap-3">
        {PAGES.map(([slug, note]) => (
          <li key={slug}>
            <Link
              href={`/dev/mockups/${slug}`}
              className="text-[#22d3ee] underline-offset-4 hover:underline"
            >
              /dev/mockups/{slug}
            </Link>
            <span className="ml-3 text-white/60">{note}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
