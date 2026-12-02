import { type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * An icon that points along the reading direction (chevrons, back/forward arrows): mirrored in
 * right-to-left pages (docs/ENGINEERING.md §5). Icons for physical things don't use this.
 */
export function DirectionalIcon({
  icon: Icon,
  className,
}: {
  icon: LucideIcon;
  className?: string;
}) {
  return <Icon aria-hidden className={cn('rtl:-scale-x-100', className)} />;
}
