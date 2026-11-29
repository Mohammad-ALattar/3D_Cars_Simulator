import { HeroStill } from '@/features/marketing/hero/HeroStill';
import { devOnlyPage } from '@/lib/dev-only';

/** Dev only (404 in production): one hero frame for `pnpm assets:hero-stills`. */
export default async function HeroStillPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  devOnlyPage();
  const p = Math.min(1, Math.max(0, Number((await searchParams).p ?? 0) || 0));
  return (
    <main className="h-dvh w-screen bg-studio">
      <HeroStill p={p} />
    </main>
  );
}
