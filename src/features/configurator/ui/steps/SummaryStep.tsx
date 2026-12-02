import { useMemo } from 'react';

import { enabledServices } from '@/features/catalog/selectors';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';
import { isolateRanges } from '@/components/bidi';
import { useConfigurator } from '../../state/context';
import { type Step } from '../../state/store';
import { describeConfiguration } from '../../summary';
import { useCatalog } from '../catalog-context';
import { OptionCard, SectionTitle } from '../OptionCard';
import { ShareDesign } from '../ShareDesign';

/** Which step edits a summary line (first segment of its key). */
const EDIT_STEP: Record<string, Step> = {
  vehicle: 'vehicle',
  paint: 'paint',
  ppf: 'ppf',
  'ppf-addons': 'ppf',
  tint: 'tint',
};

export function SummaryStep() {
  const copy = useMessages(configuratorMessages).summary;
  const configuratorCopy = useMessages(configuratorMessages);
  const catalog = useCatalog();
  const config = useConfigurator((s) => s.config);
  const setStep = useConfigurator((s) => s.setStep);
  const setService = useConfigurator((s) => s.setService);
  const lines = useMemo(
    () =>
      describeConfiguration(config, catalog, configuratorCopy).filter(
        (l) => !l.key.startsWith('service-'),
      ),
    [config, catalog, configuratorCopy],
  );
  const services = enabledServices(catalog);

  return (
    <div>
      <dl className="divide-y divide-neutral-200 rounded-[var(--radius)] border border-neutral-200 bg-white/70">
        {lines.map((l) => {
          const step = EDIT_STEP[l.key] ?? EDIT_STEP[l.key.split('-')[0] ?? ''];
          return (
            <div key={l.key} className="flex items-start gap-3 px-3 py-2">
              <dt className="w-32 shrink-0 text-xs text-neutral-500">{l.label}</dt>
              <dd className="min-w-0 flex-1 text-sm text-neutral-900">
                {isolateRanges(l.value)}
                {l.notRendered && (
                  <span className="block text-[11px] text-neutral-500">{copy.notRendered}</span>
                )}
                {l.legalWarning && (
                  <span className="block text-[11px] font-medium text-amber-700">
                    {catalog.tint.legal.note ?? configuratorCopy.tint.legalWarning}
                  </span>
                )}
              </dd>
              {step && (
                <button
                  type="button"
                  onClick={() => setStep(step)}
                  className="text-xs font-medium text-neutral-700 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none"
                  aria-label={`${copy.edit} ${l.label}`}
                >
                  {copy.edit}
                </button>
              )}
            </div>
          );
        })}
      </dl>

      {services.length > 0 && (
        <>
          <SectionTitle hint={copy.servicesHint}>{copy.services}</SectionTitle>
          <fieldset className="grid gap-2">
            <legend className="sr-only">{copy.services}</legend>
            {services.map((s) => {
              const chosen = config.services.find((x) => x.id === s.id);
              return (
                <OptionCard
                  key={s.id}
                  type="checkbox"
                  name="services"
                  value={s.id}
                  checked={Boolean(chosen)}
                  onChange={() => setService(s.id, chosen ? null : s.tiers?.[0])}
                  title={s.name}
                  trailing={
                    chosen && s.tiers?.length ? (
                      <select
                        aria-label={`${s.name} ${copy.tier}`}
                        value={chosen.tier}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setService(s.id, e.target.value)}
                        className="h-8 rounded-md border border-neutral-300 bg-white px-2 text-xs"
                      >
                        {s.tiers.map((t) => (
                          <option key={t} value={t}>
                            {configuratorCopy.serviceTier(t)}
                          </option>
                        ))}
                      </select>
                    ) : undefined
                  }
                />
              );
            })}
          </fieldset>
        </>
      )}
      <ShareDesign />
    </div>
  );
}
