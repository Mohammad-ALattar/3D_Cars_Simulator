import { useId, useState } from 'react';

import { PAINT_FINISHES, type PaintFinish } from '@/config/domain';
import { enabledPaints } from '@/features/catalog/selectors';
import { cn } from '@/lib/utils';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';
import { useConfigurator } from '../../state/context';
import { useCatalog } from '../catalog-context';
import { SectionTitle } from '../OptionCard';

export function PaintStep() {
  const copy = useMessages(configuratorMessages).paint;
  const catalog = useCatalog();
  const paint = useConfigurator((s) => s.config.paint);
  const setPaint = useConfigurator((s) => s.setPaint);
  const setCustomPaint = useConfigurator((s) => s.setCustomPaint);
  const isCustom = 'custom' in paint;
  const [customHex, setCustomHex] = useState(isCustom ? paint.hex : '#4b4e53');
  const [customFinish, setCustomFinish] = useState<PaintFinish>(
    isCustom ? paint.finish : 'metallic',
  );
  const id = useId();
  const paints = enabledPaints(catalog);
  const selected = !isCustom ? paints.find((p) => p.id === paint.id) : undefined;

  return (
    <div>
      <fieldset>
        <legend className="sr-only">{copy.legend}</legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-4">
          {paints.map((p) => {
            const checked = !isCustom && paint.id === p.id;
            return (
              <label
                key={p.id}
                title={`${p.name} · ${copy.finish[p.finish]}`}
                className={cn(
                  'relative flex cursor-pointer flex-col items-center gap-1 rounded-[var(--radius)] p-1.5 text-center',
                  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--ring)]',
                  checked ? 'bg-white shadow-sm ring-2 ring-primary' : 'hover:bg-white/60',
                )}
              >
                <input
                  type="radio"
                  name="paint"
                  value={p.id}
                  checked={checked}
                  onChange={() => setPaint(p.id)}
                  className="sr-only"
                  aria-label={`${p.name}, ${copy.finish[p.finish]}`}
                />
                <span
                  aria-hidden
                  className="size-10 rounded-full border border-black/10 shadow-inner"
                  style={{ background: p.hex }}
                />
                <span className="line-clamp-2 text-[11px] leading-tight text-neutral-700">
                  {p.name}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <p aria-live="polite" className="mt-3 text-sm text-neutral-700">
        {selected
          ? `${selected.name} · ${copy.finish[selected.finish]}`
          : isCustom
            ? `${copy.customColor} ${paint.hex.toUpperCase()} · ${copy.finish[paint.finish]}`
            : ''}
      </p>

      {catalog.allowCustomPaint && (
        <>
          <SectionTitle hint={copy.customHint}>{copy.custom}</SectionTitle>
          <div
            className={cn(
              'flex flex-wrap items-center gap-3 rounded-[var(--radius)] border bg-white/70 p-3',
              isCustom ? 'border-primary' : 'border-neutral-200',
            )}
          >
            <label htmlFor={`${id}-color`} className="sr-only">
              {copy.customColor}
            </label>
            <input
              id={`${id}-color`}
              type="color"
              value={customHex}
              onChange={(e) => {
                setCustomHex(e.target.value);
                setCustomPaint(e.target.value, customFinish);
              }}
              className="size-10 cursor-pointer rounded-md border border-neutral-300 bg-transparent"
            />
            <label htmlFor={`${id}-finish`} className="text-sm text-neutral-700">
              {copy.customFinish}
            </label>
            <select
              id={`${id}-finish`}
              value={customFinish}
              onChange={(e) => {
                const finish = e.target.value as PaintFinish;
                setCustomFinish(finish);
                setCustomPaint(customHex, finish);
              }}
              className="h-9 rounded-md border border-neutral-300 bg-white px-2 text-sm"
            >
              {PAINT_FINISHES.map((f) => (
                <option key={f} value={f}>
                  {copy.finish[f]}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
    </div>
  );
}
