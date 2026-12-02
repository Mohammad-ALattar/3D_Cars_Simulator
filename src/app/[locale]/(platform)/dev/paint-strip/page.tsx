import { notFound } from 'next/navigation';

import { PaintStripLoader } from './loader';

/** Dev-only paint calibration page (docs/CATALOG.md §1). Not available in production builds. */
export default function PaintStripPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <PaintStripLoader />;
}
