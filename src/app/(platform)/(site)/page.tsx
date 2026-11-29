import { marketingCopy } from '@/content/copy';
import { PlatformHeader } from '@/features/marketing/chrome';
import { ScrollHero } from '@/features/marketing/hero/ScrollHero';

export default function PlatformHome() {
  const { hero } = marketingCopy;
  return (
    <>
      <PlatformHeader overlay />
      <main id="main">
        <ScrollHero
          headline={hero.headline}
          cta={{ href: '/request-access', label: marketingCopy.nav.requestAccess }}
          skipLabel={hero.skip}
        />
      </main>
    </>
  );
}
