import { HeroLive } from '@/features/mockups/HeroLive';
import { accentVars } from '@/features/mockups/sections';
import { PLATFORM_ACCENT } from '@/features/mockups/tokens';
import { tenantSiteUrl } from '@/lib/urls';

import { devOnly, param, type SearchParams } from '../dev-only';

export default async function HeroLivePage({ searchParams }: { searchParams: SearchParams }) {
  devOnly();
  return (
    <main style={accentVars(PLATFORM_ACCENT)} className="bg-[#0b0c0e]">
      <HeroLive
        headline="Sell film on a car they can turn"
        cta={{ label: 'See the live demo', href: `${tenantSiteUrl('demo')}/configure` }}
        forceReduced={(await param(searchParams, 'motion')) === 'reduce'}
      />
      <section className="px-6 py-24 text-white sm:px-12">
        <p className="max-w-xl text-white/70">
          End of the hero sequence. The rest of the page follows here.
        </p>
      </section>
    </main>
  );
}
