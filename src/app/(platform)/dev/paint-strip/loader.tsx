'use client';

import dynamic from 'next/dynamic';

const PaintStrip = dynamic(() => import('@/features/configurator/dev/PaintStrip'), { ssr: false });

export function PaintStripLoader() {
  return <PaintStrip />;
}
