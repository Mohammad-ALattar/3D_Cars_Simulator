'use client';

import { ErrorState } from '@/components/site/ErrorState';

export default function SurfaceError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="platform-theme">
      <ErrorState {...props} tone="studio" />
    </div>
  );
}
