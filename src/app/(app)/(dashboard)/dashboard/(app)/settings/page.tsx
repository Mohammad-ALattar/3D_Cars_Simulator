import { appRedirect } from '@/lib/app-redirect';
import { requireTenant } from '@/lib/guards';
import { can } from '@/lib/permissions';

export default async function SettingsIndex() {
  const { tenant } = await requireTenant();
  appRedirect(
    can(tenant.role, 'branding') ? '/dashboard/settings/branding' : '/dashboard/settings/gallery',
  );
}
