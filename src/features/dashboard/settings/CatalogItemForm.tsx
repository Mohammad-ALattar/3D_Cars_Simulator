'use client';

import { useId, useState, useTransition } from 'react';

import { updateCatalogItemAction } from '@/app/(app)/(dashboard)/dashboard/(app)/settings/actions';
import { Button } from '@/components/ui/button';
import { settingsMessages } from '@/i18n/messages/settings';
import { useMessages } from '@/i18n/client';
import { type Locale } from '@/i18n/locales';
import { type CatalogSection } from '@/features/catalog/edit';
import { type Spec } from '@/features/catalog/types';

export interface CatalogItemView {
  section: CatalogSection;
  id: string;
  name: string;
  enabled: boolean;
  specs?: Spec[];
  overridden: boolean;
  /** Paint swatch. */
  hex?: string;
}

/** One catalog item: offered on/off, spec rows (kits, films), reset to the platform default. */
export function CatalogItemForm({
  item,
  locale,
}: {
  item: CatalogItemView;
  /** The language the specs are shown and edited in. */
  locale: Locale;
}) {
  const settingsCopy = useMessages(settingsMessages);
  const copy = settingsCopy.catalog;
  const checkboxId = useId();
  const [enabled, setEnabled] = useState(item.enabled);
  const [specs, setSpecs] = useState<Spec[] | undefined>(item.specs);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty =
    enabled !== item.enabled ||
    JSON.stringify(specs ?? null) !== JSON.stringify(item.specs ?? null);

  const send = (patch: { enabled?: boolean; specs?: Spec[] } | null) => {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateCatalogItemAction({
        section: item.section,
        id: item.id,
        patch,
        locale,
      });
      if (result.ok) setSaved(true);
      else setError(copy.errors[result.code] ?? copy.errors.server);
    });
  };

  const setSpec = (i: number, field: keyof Spec, value: string) =>
    setSpecs((rows) => rows?.map((r, j) => (j === i ? { ...r, [field]: value } : r)));

  return (
    <li className="rounded-lg border p-4" data-testid={`catalog-item-${item.section}-${item.id}`}>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          send({ enabled, ...(specs ? { specs } : {}) });
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label htmlFor={checkboxId} className="flex items-center gap-3">
            <input
              id={checkboxId}
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="size-4"
            />
            {item.hex && (
              <span
                aria-hidden
                className="size-5 rounded-full border"
                style={{ backgroundColor: item.hex }}
              />
            )}
            <span className="font-medium">{item.name}</span>
            <span className="sr-only">{copy.offered}</span>
          </label>
          {item.overridden && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {copy.customised}
            </span>
          )}
        </div>

        {specs && (
          <fieldset className="grid gap-2">
            <legend className="text-xs font-medium text-muted-foreground">{copy.specs}</legend>
            {specs.map((s, i) => (
              <div key={i} className="grid grid-cols-[1fr_1.5fr_auto] gap-2">
                <input
                  aria-label={`${copy.specLabel} ${i + 1}`}
                  value={s.label}
                  maxLength={60}
                  onChange={(e) => setSpec(i, 'label', e.target.value)}
                  className="h-9 rounded-md border border-input px-2 text-sm"
                />
                <input
                  aria-label={`${copy.specValue} ${i + 1}`}
                  value={s.value}
                  maxLength={200}
                  onChange={(e) => setSpec(i, 'value', e.target.value)}
                  className="h-9 rounded-md border border-input px-2 text-sm"
                />
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setSpecs((rows) => rows?.filter((_, j) => j !== i))}
                >
                  {copy.removeSpec}
                </Button>
              </div>
            ))}
            {specs.length < 20 && (
              <Button
                type="button"
                variant="outline"
                className="w-fit"
                onClick={() => setSpecs((rows) => [...(rows ?? []), { label: '', value: '' }])}
              >
                {copy.addSpec}
              </Button>
            )}
          </fieldset>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending || !dirty}>
            {pending ? settingsCopy.saving : settingsCopy.save}
          </Button>
          {item.overridden && (
            <Button type="button" variant="ghost" disabled={pending} onClick={() => send(null)}>
              {copy.reset}
            </Button>
          )}
          {saved && !dirty && (
            <span role="status" className="text-sm text-emerald-700">
              {settingsCopy.saved}
            </span>
          )}
          {error && (
            <span role="alert" className="text-sm text-destructive">
              {error}
            </span>
          )}
        </div>
      </form>
    </li>
  );
}
