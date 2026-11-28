import { type VehicleId } from '@/config/domain';
import { cn } from '@/lib/utils';

/** Build-time renders (`pnpm assets:posters`): default configuration, overview camera. */
export const POSTER_VERSION = 1;
export const posterUrl = (vehicle: VehicleId, form: 'desktop' | 'mobile') =>
  `/posters/${vehicle}-${form}.v${POSTER_VERSION}.webp`;

/**
 * Pre-rendered picture of the vehicle, in the server HTML so it paints immediately (the page's LCP)
 * while the 3D viewer loads; the canvas crossfades in over it (PLAN §6.4). Decorative (`alt=""`):
 * the canvas carries the accessible description. A plain <img>: a fixed build-time asset needs no
 * next/image resizing round-trip.
 */
export function Poster({ vehicle, hidden }: { vehicle: VehicleId; hidden: boolean }) {
  return (
    <picture
      className={cn(
        'pointer-events-none absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none',
        hidden ? 'opacity-0' : 'opacity-100',
      )}
    >
      <source media="(min-width: 1024px)" srcSet={posterUrl(vehicle, 'desktop')} />
      <img
        src={posterUrl(vehicle, 'mobile')}
        alt=""
        fetchPriority="high"
        decoding="async"
        className="size-full object-cover"
      />
    </picture>
  );
}
