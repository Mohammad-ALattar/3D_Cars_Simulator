import { SkipLink } from '@/components/site/SkipLink';
import { PlatformFooter } from '@/features/marketing/chrome';

/** Public platform pages: Night Studio, Volt Cyan accent. Each page renders its own header. */
export default function PlatformSiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="studio platform-theme relative min-h-dvh">
      <SkipLink />
      {children}
      <PlatformFooter />
    </div>
  );
}
