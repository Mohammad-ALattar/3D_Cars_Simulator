/**
 * Seeds one demo tenant (slug "demo") with sample catalog data. Idempotent: skips if it exists.
 *
 *   pnpm db:seed
 *
 * D12: catalog content is per tenant. The film specs below are the legacy specs, used here only
 * as the demo tenant's sample data, never as a global default.
 */
import { eq } from 'drizzle-orm';

import { type Film, type Paint } from '@/config/domain';
import { db, pool } from '@/db';
import { tenants } from '@/db/schema';
import { createTenant } from '@/lib/tenants/service';

const DEMO_SLUG = 'demo';

// Legacy swatches (legacy/src/components/ColorPicker.tsx). The swatch hex IS the 3D color now.
// The legacy "Purple" (#D5D1CC, actually beige) is omitted: its name contradicts its color.
const paints: Paint[] = [
  { id: 'white', name: 'White', hex: '#f8f8f8' },
  { id: 'black', name: 'Black', hex: '#0a0a0a' },
  { id: 'gray', name: 'Gray', hex: '#3e3a39' },
  { id: 'red', name: 'Red', hex: '#9e1b32' },
  { id: 'orange', name: 'Orange', hex: '#e96b3f' },
  { id: 'green', name: 'Green', hex: '#7eb26d' },
  { id: 'blue', name: 'Blue', hex: '#0d1a4a' },
];

// Legacy specs (legacy/src/components/WindowTint.tsx), mapped to the new TintFilm ids.
const films: Film[] = [
  {
    id: 'standard',
    enabled: true,
    name: 'Standard',
    subtitle: 'Black',
    specs: [
      { label: 'UV Rejection', value: '> 99%' },
      { label: 'Heat Rejection (TSER)', value: '30–43%' },
      { label: 'Technology', value: 'Deep-dyed true black' },
      { label: 'Signal', value: 'No interference' },
      { label: 'Benefits', value: 'Budget-friendly style & privacy' },
    ],
  },
  {
    id: 'ceramic',
    enabled: true,
    name: 'Premium',
    subtitle: 'Black Ceramic',
    specs: [
      { label: 'UV Rejection', value: '> 99%' },
      { label: 'Heat Rejection (TSER)', value: '50–63%' },
      { label: 'Technology', value: 'Nano-ceramic technology' },
      { label: 'Clarity', value: 'Excellent clarity & glare reduction' },
      { label: 'Signal', value: 'No interference' },
    ],
  },
  {
    id: 'ceramic-i3',
    enabled: true,
    name: 'Premium Plus',
    subtitle: 'Ceramic I3',
    specs: [
      { label: 'UV Rejection', value: '> 99%' },
      { label: 'Heat Rejection (TSER)', value: '56–71%' },
      { label: 'IR Rejection', value: '~93%' },
      { label: 'Technology', value: 'Premium multi-layer ceramic' },
      { label: 'Warranty', value: 'Fade-resistant, lifetime warranty' },
    ],
  },
  {
    id: 'air-ceramic-i3',
    enabled: true,
    name: 'Advanced',
    subtitle: 'Air Ceramic I3',
    specs: [
      { label: 'UV Rejection', value: '> 99%' },
      { label: 'IR Rejection', value: 'High 90%+' },
      { label: 'Technology', value: 'Advanced nano-ceramic tech' },
      { label: 'Performance', value: 'Maximum comfort & solar rejection' },
      { label: 'Warranty', value: 'Fade-resistant, lifetime warranty' },
    ],
  },
];

async function main() {
  const [existing] = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.slug, DEMO_SLUG));
  if (existing) {
    console.log(`Demo tenant "${DEMO_SLUG}" already exists (${existing.id}); nothing to do.`);
    return;
  }

  const result = await createTenant({
    name: 'Demo Tint Studio',
    slug: DEMO_SLUG,
    notificationEmail: 'demo@example.com',
    brand: { logoUrl: null, primary: '#f4f4f5', accent: '#e11d48', radius: 0.75 },
    contact: {
      email: 'demo@example.com',
      phone: '+1 555 0100',
      address: '100 Demo Street',
      hours: 'Mon–Fri 9:00–18:00',
    },
    catalog: {
      vehicles: ['coupe', 'suv', 'pickup'],
      ppfKits: ['none', 'partial-front', 'full-front', 'full-car'],
      paints,
      films,
    },
  });
  if (!result.ok) throw new Error(`Seed failed: ${result.code}`);
  console.log(`Seeded demo tenant "${DEMO_SLUG}" (${result.tenantId}).`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
