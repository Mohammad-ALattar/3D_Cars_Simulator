'use client';

import { type LeadStatus } from '@/config/domain';
import { dashboardMessages } from '@/i18n/messages/dashboard';
import { useMessages } from '@/i18n/client';
import { cn } from '@/lib/utils';

const TONE: Record<LeadStatus, string> = {
  new: 'bg-cyan-100 text-cyan-900',
  contacted: 'bg-amber-100 text-amber-900',
  booked: 'bg-emerald-100 text-emerald-900',
  done: 'bg-neutral-200 text-neutral-800',
  lost: 'bg-rose-100 text-rose-900',
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  const dashboardCopy = useMessages(dashboardMessages);
  return (
    <span
      className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium', TONE[status])}
    >
      {dashboardCopy.status[status]}
    </span>
  );
}
