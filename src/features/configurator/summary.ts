import { type Configuration, type Vlt } from '@/config/domain';
import { type TenantCatalog } from '@/features/catalog/types';
import { VEHICLES } from '@/features/vehicles';

/**
 * Human-readable configuration (summary step, lead record, emails). Display names are resolved at
 * submit time and stored on the lead, so a later catalog rename never changes old leads (CATALOG §5).
 */
export interface SummaryLine {
  /** Stable key (for tests / email layout). */
  key: string;
  label: string;
  value: string;
  /** "Listed in your quote" items that the 3D preview does not show. */
  notRendered?: boolean;
  /** Darker than the tenant's configured legal minimum for this zone. */
  legalWarning?: boolean;
}

const FINISH_LABEL = {
  solid: 'Solid',
  metallic: 'Metallic',
  pearl: 'Pearl',
  matte: 'Matte',
} as const;
const PPF_FINISH_LABEL = { gloss: 'Gloss', matte: 'Matte (satin)' } as const;

export const shadeLabel = (vlt: Vlt | null) => (vlt === null ? 'No tint' : `${vlt}% VLT`);

export function describeConfiguration(c: Configuration, catalog: TenantCatalog): SummaryLine[] {
  const lines: SummaryLine[] = [
    { key: 'vehicle', label: 'Vehicle', value: VEHICLES[c.vehicle].label },
  ];

  if ('custom' in c.paint) {
    lines.push({
      key: 'paint',
      label: 'Paint',
      value: `Custom ${c.paint.hex.toUpperCase()} (${FINISH_LABEL[c.paint.finish]})`,
    });
  } else {
    const paintId = c.paint.id;
    const paint = catalog.paints.find((p) => p.id === paintId);
    lines.push({
      key: 'paint',
      label: 'Paint',
      value: paint ? `${paint.name} (${FINISH_LABEL[paint.finish]})` : paintId,
    });
  }

  const pkg = catalog.ppf.packages.find((p) => p.id === c.ppf.package);
  lines.push({
    key: 'ppf',
    label: 'Paint protection film',
    value:
      c.ppf.package === 'none'
        ? (pkg?.name ?? 'No PPF')
        : `${pkg?.name ?? c.ppf.package}, ${PPF_FINISH_LABEL[c.ppf.finish]}`,
    notRendered: c.ppf.package === 'track',
  });
  if (c.ppf.addons.length) {
    lines.push({
      key: 'ppf-addons',
      label: 'PPF add-ons',
      value: c.ppf.addons
        .map((id) => catalog.ppf.addons.find((a) => a.id === id)?.name ?? id)
        .join(', '),
      notRendered: true,
    });
  }

  const tinted = [c.tint.windshield, c.tint.frontSide, c.tint.rearSide, c.tint.rearWindshield].some(
    (v) => v !== null,
  );
  const product = catalog.tint.products.find((p) => p.id === c.tint.productId);
  if (tinted && product)
    lines.push({ key: 'tint-film', label: 'Window film', value: product.name });

  const legal = catalog.tint.legal.minVlt;
  const zone = (key: 'windshield' | 'frontSide' | 'rearSide' | 'rearWindshield', label: string) => {
    const vlt = c.tint[key];
    const min = legal[key];
    lines.push({
      key: `tint-${key}`,
      label,
      value: shadeLabel(vlt),
      legalWarning: vlt !== null && min !== undefined && vlt < min,
    });
  };
  zone('windshield', 'Windshield');
  if (c.tint.visorStrip)
    lines.push({
      key: 'tint-visor',
      label: 'Windshield visor strip',
      value: shadeLabel(catalog.tint.visorStripVlt),
    });
  zone('frontSide', 'Front side windows');
  zone('rearSide', 'Rear side windows');
  zone('rearWindshield', 'Rear windshield');
  if (VEHICLES[c.vehicle].zones.glass.sunroof.length) {
    lines.push({
      key: 'tint-sunroof',
      label: 'Sunroof',
      value:
        c.tint.sunroof === 'follow-rear'
          ? `${shadeLabel(c.tint.rearSide)} (same as rear)`
          : shadeLabel(c.tint.sunroof),
    });
  }

  for (const s of c.services) {
    const service = catalog.services.find((x) => x.id === s.id);
    lines.push({
      key: `service-${s.id}`,
      label: 'Service',
      value: `${service?.name ?? s.id}${s.tier ? ` (${s.tier})` : ''}`,
      notRendered: true,
    });
  }
  return lines;
}
