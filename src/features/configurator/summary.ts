import { type Configuration, type Vlt } from '@/config/domain';
import { type TenantCatalog } from '@/features/catalog/types';
import { VEHICLES } from '@/features/vehicles';
import { configuratorMessages, type ConfiguratorMessages } from '@/i18n/messages/configurator';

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

/**
 * `copy`: the configurator messages of the language the summary is for (labels, vehicle names,
 * finishes, shades). Catalog names come from `catalog`, resolved in the same language.
 */
export function describeConfiguration(
  c: Configuration,
  catalog: TenantCatalog,
  copy: ConfiguratorMessages = configuratorMessages.en,
): SummaryLine[] {
  const L = copy.summary.lines;
  const finish = (f: keyof typeof copy.paint.finish) => copy.paint.finish[f];
  const shadeLabel = (vlt: Vlt | null) => copy.summary.shadeVlt(vlt);
  const lines: SummaryLine[] = [
    {
      key: 'vehicle',
      label: L.vehicle,
      value: copy.vehicleNames[c.vehicle] ?? VEHICLES[c.vehicle].label,
    },
  ];

  if ('custom' in c.paint) {
    lines.push({
      key: 'paint',
      label: L.paint,
      value: copy.summary.customPaint(c.paint.hex.toUpperCase(), finish(c.paint.finish)),
    });
  } else {
    const paintId = c.paint.id;
    const paint = catalog.paints.find((p) => p.id === paintId);
    lines.push({
      key: 'paint',
      label: L.paint,
      value: paint ? `${paint.name} (${finish(paint.finish)})` : paintId,
    });
  }

  const pkg = catalog.ppf.packages.find((p) => p.id === c.ppf.package);
  lines.push({
    key: 'ppf',
    label: L.ppf,
    value:
      c.ppf.package === 'none'
        ? (pkg?.name ?? copy.summary.noPpf)
        : `${pkg?.name ?? c.ppf.package}, ${copy.ppf.finishes[c.ppf.finish]}`,
    notRendered: c.ppf.package === 'track',
  });
  if (c.ppf.addons.length) {
    lines.push({
      key: 'ppf-addons',
      label: L.ppfAddons,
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
  if (tinted && product) lines.push({ key: 'tint-film', label: L.tintFilm, value: product.name });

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
  zone('windshield', copy.tint.windshield);
  if (c.tint.visorStrip)
    lines.push({
      key: 'tint-visor',
      label: copy.tint.visorStrip,
      value: shadeLabel(catalog.tint.visorStripVlt),
    });
  zone('frontSide', copy.tint.frontSide);
  zone('rearSide', copy.tint.rearSide);
  zone('rearWindshield', copy.tint.rearWindshield);
  if (VEHICLES[c.vehicle].zones.glass.sunroof.length) {
    lines.push({
      key: 'tint-sunroof',
      label: copy.tint.sunroof,
      value:
        c.tint.sunroof === 'follow-rear'
          ? copy.summary.sameAsRear(shadeLabel(c.tint.rearSide))
          : shadeLabel(c.tint.sunroof),
    });
  }

  for (const s of c.services) {
    const service = catalog.services.find((x) => x.id === s.id);
    lines.push({
      key: `service-${s.id}`,
      label: L.service,
      value: `${service?.name ?? s.id}${s.tier ? ` (${copy.serviceTier(s.tier)})` : ''}`,
      notRendered: true,
    });
  }
  return lines;
}
