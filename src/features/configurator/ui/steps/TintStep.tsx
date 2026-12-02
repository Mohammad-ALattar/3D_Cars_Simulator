import { enabledProducts } from '@/features/catalog/selectors';
import { type LegalZone } from '@/features/catalog/types';
import { VEHICLES } from '@/features/vehicles';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';
import { isolateRanges } from '@/components/bidi';
import { useConfigurator } from '../../state/context';
import { useCatalog } from '../catalog-context';
import { OptionCard, SectionTitle } from '../OptionCard';
import { ShadeSlider } from '../ShadeSlider';

const SIDE_ZONES = ['frontSide', 'rearSide', 'rearWindshield'] as const;

export function TintStep() {
  const copy = useMessages(configuratorMessages).tint;
  const catalog = useCatalog();
  const tint = useConfigurator((s) => s.config.tint);
  const vehicle = useConfigurator((s) => s.config.vehicle);
  const setProduct = useConfigurator((s) => s.setTintProduct);
  const setVlt = useConfigurator((s) => s.setVlt);
  const setSunroof = useConfigurator((s) => s.setSunroof);
  const setVisorStrip = useConfigurator((s) => s.setVisorStrip);
  const { shades, windshieldShades, legal } = catalog.tint;
  const hasSunroof = VEHICLES[vehicle].zones.glass.sunroof.length > 0;

  // UI never blocks a darker choice; it notes it (CATALOG §3, legal limits).
  const warn = (zone: LegalZone) => {
    const min = legal.minVlt[zone];
    const v = tint[zone];
    return min !== undefined && v !== null && v < min
      ? (legal.note ?? copy.legalWarning)
      : undefined;
  };

  return (
    <div>
      <SectionTitle>{copy.film}</SectionTitle>
      <fieldset className="grid gap-2">
        <legend className="sr-only">{copy.film}</legend>
        {enabledProducts(catalog).map((p) => (
          <OptionCard
            key={p.id}
            type="radio"
            name="tint-product"
            value={p.id}
            checked={tint.productId === p.id}
            onChange={() => setProduct(p.id)}
            title={p.name}
            description={p.specs.map((s, i) => (
              <span key={s.label}>
                {i > 0 && ' · '}
                {s.label}: {isolateRanges(s.value)}
              </span>
            ))}
          />
        ))}
      </fieldset>

      <SectionTitle hint={copy.vltHelp}>{copy.zones}</SectionTitle>
      <ShadeSlider
        label={copy.windshield}
        shades={windshieldShades}
        value={tint.windshield}
        onChange={(v) => setVlt('windshield', v)}
        warning={warn('windshield')}
      />
      {catalog.tint.visorStrip && (
        <label className="mb-2 flex cursor-pointer items-center gap-2 text-sm text-neutral-800">
          <input
            type="checkbox"
            checked={tint.visorStrip}
            onChange={(e) => setVisorStrip(e.target.checked)}
            className="size-4 accent-[var(--primary)]"
          />
          {copy.visorStrip} ({catalog.tint.visorStripVlt}%)
        </label>
      )}
      {SIDE_ZONES.map((zone) => (
        <ShadeSlider
          key={zone}
          label={copy[zone]}
          shades={shades}
          value={tint[zone]}
          onChange={(v) => setVlt(zone, v)}
          warning={warn(zone)}
        />
      ))}
      {hasSunroof && (
        <div className="py-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-neutral-800">
            <input
              type="checkbox"
              checked={tint.sunroof === 'follow-rear'}
              onChange={(e) => setSunroof(e.target.checked ? 'follow-rear' : tint.rearSide)}
              className="size-4 accent-[var(--primary)]"
            />
            {copy.sunroof}: {copy.sunroofFollow}
          </label>
          {tint.sunroof !== 'follow-rear' && (
            <ShadeSlider
              label={copy.sunroof}
              shades={shades}
              value={tint.sunroof}
              onChange={setSunroof}
            />
          )}
        </div>
      )}
    </div>
  );
}
