import { redirect } from 'next/navigation';

import { requireTenant } from '@/lib/guards';
import { can } from '@/lib/permissions';

export default async function SettingsIndex() {
  const { tenant } = await requireTenant();
  redirect(
    can(tenant.role, 'branding') ? '/dashboard/settings/branding' : '/dashboard/settings/gallery',
  );
}
