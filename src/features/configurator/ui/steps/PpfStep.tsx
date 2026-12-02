import { enabledAddons, enabledPackages } from '@/features/catalog/selectors';
import { cn } from '@/lib/utils';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';
import { useConfigurator } from '../../state/context';
import { useCatalog } from '../catalog-context';
import { OptionCard, SectionTitle } from '../OptionCard';

export function PpfStep() {
  const copy = useMessages(configuratorMessages).ppf;
  const catalog = useCatalog();
  const ppf = useConfigurator((s) => s.config.ppf);
  const setPackage = useConfigurator((s) => s.setPpfPackage);
  const setFinish = useConfigurator((s) => s.setPpfFinish);
  const toggleAddon = useConfigurator((s) => s.toggleAddon);
  const addons = enabledAddons(catalog);

  return (
    <div>
      <SectionTitle>{copy.packages}</SectionTitle>
      <fieldset className="grid gap-2">
        <legend className="sr-only">{copy.packages}</legend>
        {enabledPackages(catalog).map((p) => (
          <OptionCard
            key={p.id}
            type="radio"
            name="ppf-package"
            value={p.id}
            checked={ppf.package === p.id}
            onChange={() => setPackage(p.id)}
            title={p.name}
            description={copy.coverage[p.id]}
          />
        ))}
      </fieldset>
      {ppf.package === 'track' && (
        <p role="status" className="mt-2 text-xs text-neutral-600">
          {copy.trackPreview}
        </p>
      )}

      {ppf.package !== 'none' && catalog.ppf.finishes.length > 1 && (
        <>
          <SectionTitle>{copy.finish}</SectionTitle>
          <fieldset className="grid grid-cols-2 gap-1 rounded-[var(--radius)] bg-neutral-200/70 p-1">
            <legend className="sr-only">{copy.finish}</legend>
            {catalog.ppf.finishes.map((f) => (
              <label
                key={f}
                className={cn(
                  'cursor-pointer rounded-[calc(var(--radius)-4px)] px-3 py-2 text-center text-sm font-medium',
                  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--ring)]',
                  ppf.finish === f ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600',
                )}
              >
                <input
                  type="radio"
                  name="ppf-finish"
                  value={f}
                  checked={ppf.finish === f}
                  onChange={() => setFinish(f)}
                  className="sr-only"
                />
                {copy.finishes[f]}
              </label>
            ))}
          </fieldset>
        </>
      )}

      {ppf.package !== 'none' && addons.length > 0 && (
        <>
          <SectionTitle hint={copy.addonsHint}>{copy.addons}</SectionTitle>
          <fieldset className="grid gap-2">
            <legend className="sr-only">{copy.addons}</legend>
            {addons.map((a) => (
              <OptionCard
                key={a.id}
                type="checkbox"
                name="ppf-addons"
                value={a.id}
                checked={ppf.addons.includes(a.id)}
                onChange={() => toggleAddon(a.id)}
                title={a.name}
              />
            ))}
          </fieldset>
        </>
      )}
    </div>
  );
}
