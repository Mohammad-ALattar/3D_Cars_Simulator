'use client';

import dynamic from 'next/dynamic';

const PaintStrip = dynamic(() => import('@/features/configurator/paint-strip'), { ssr: false });

export function PaintStripLoader() {
  return <PaintStrip />;
}
