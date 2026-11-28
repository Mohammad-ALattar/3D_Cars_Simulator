import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { env } from '@/env';

/** Placeholder: the marketing home with the scroll-driven 3D hero is Phase 3. */
export default function PlatformHome() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">{env.PLATFORM_NAME}</h1>
      <Button asChild>
        <Link href="/login">Sign in</Link>
      </Button>
    </main>
  );
}
