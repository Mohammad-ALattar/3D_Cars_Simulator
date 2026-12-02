'use client';

import { useRef, useState, useTransition } from 'react';

import {
  deleteGalleryImageAction,
  finalizeGalleryAction,
  reorderGalleryAction,
  updateGalleryImageAction,
} from '@/app/(app)/(dashboard)/dashboard/(app)/settings/actions';
import { Button } from '@/components/ui/button';
import { VEHICLE_IDS, type VehicleId } from '@/config/domain';
import { settingsMessages } from '@/i18n/messages/settings';
import { useMessages } from '@/i18n/client';
import { toLocalizedText, type LocalizedText } from '@/i18n/localized';
import { dirOf, LOCALE_NAMES, type Locale } from '@/i18n/locales';
import { VEHICLES } from '@/features/vehicles';
import { ACCEPTED_MIME_TYPES } from '@/lib/storage/limits';

import { uploadToStorage } from './upload';

export interface GalleryRow {
  id: string;
  thumbUrl: string;
  caption: LocalizedText | null;
  vehicle: VehicleId | null;
}

/**
 * Settings → Gallery: upload (presigned PUT + finalize, one file at a time), caption and vehicle
 * tag, reorder with buttons (keyboard-accessible), delete with confirmation.
 */
export function GalleryManager({
  images,
  max,
  locales,
  vehicleNames,
}: {
  images: GalleryRow[];
  max: number;
  /** The site's languages: one caption field each. */
  locales: readonly Locale[];
  /** Vehicle names in the dashboard language. */
  vehicleNames: Record<string, string>;
}) {
  const settingsCopy = useMessages(settingsMessages);
  const copy = settingsCopy.gallery;
  const fileInput = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const full = images.length >= max;

  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    const list = [...files].slice(0, max - images.length);
    setErrors([]);
    startTransition(async () => {
      const failed: string[] = [];
      for (const [i, file] of list.entries()) {
        setProgress({ done: i, total: list.length });
        const put = await uploadToStorage(file, 'gallery');
        const result = put.ok ? await finalizeGalleryAction({ key: put.key }) : put;
        if (!result.ok)
          failed.push(`${file.name}: ${copy.errors[result.code] ?? copy.errors.upload_failed}`);
      }
      setProgress(null);
      setErrors(failed);
      if (fileInput.current) fileInput.current.value = '';
    });
  };

  const move = (index: number, delta: number) => {
    const ids = images.map((i) => i.id);
    const [moved] = ids.splice(index, 1);
    if (moved === undefined) return;
    ids.splice(index + delta, 0, moved);
    startTransition(async () => {
      await reorderGalleryAction(ids);
    });
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={ACCEPTED_MIME_TYPES.join(',')}
          className="sr-only"
          data-testid="gallery-file"
          onChange={(e) => upload(e.target.files)}
        />
        <Button type="button" disabled={pending || full} onClick={() => fileInput.current?.click()}>
          {progress ? copy.uploading(progress.done + 1, progress.total) : copy.add}
        </Button>
        <span className="text-sm text-muted-foreground" data-testid="gallery-count">
          {copy.count(images.length, max)}
        </span>
      </div>
      {errors.length > 0 && (
        <ul role="alert" className="grid gap-1 text-sm text-destructive">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      {images.length === 0 ? (
        <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          {copy.empty}
        </p>
      ) : (
        <ol className="grid gap-3" data-testid="gallery-list">
          {images.map((img, i) => (
            <GalleryItem
              locales={locales}
              vehicleNames={vehicleNames}
              key={img.id}
              image={img}
              first={i === 0}
              last={i === images.length - 1}
              busy={pending}
              onMove={(delta) => move(i, delta)}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

function GalleryItem({
  image,
  locales,
  vehicleNames,
  first,
  last,
  busy,
  onMove,
}: {
  image: GalleryRow;
  locales: readonly Locale[];
  vehicleNames: Record<string, string>;
  first: boolean;
  last: boolean;
  busy: boolean;
  onMove: (delta: number) => void;
}) {
  const settingsCopy = useMessages(settingsMessages);
  const copy = settingsCopy.gallery;
  const [caption, setCaption] = useState<LocalizedText>(image.caption ?? {});
  const [vehicle, setVehicle] = useState<VehicleId | ''>(image.vehicle ?? '');
  const [pending, startTransition] = useTransition();
  const cleaned = toLocalizedText(caption, locales[0] ?? 'en');
  const dirty =
    JSON.stringify(cleaned) !== JSON.stringify(toLocalizedText(image.caption ?? {}, 'en')) ||
    vehicle !== (image.vehicle ?? '');

  return (
    <li className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[8rem_1fr_auto] sm:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- R2-hosted thumbnail */}
      <img src={image.thumbUrl} alt="" className="aspect-[4/3] w-32 rounded object-cover" />
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            await updateGalleryImageAction({
              id: image.id,
              caption: Object.keys(cleaned).length > 0 ? cleaned : null,
              vehicle: vehicle || null,
            });
          });
        }}
      >
        {locales.map((locale) => (
          <label key={locale} className="grid gap-1 text-xs">
            {locales.length > 1
              ? settingsCopy.branding.inLanguage(copy.caption, LOCALE_NAMES[locale])
              : copy.caption}
            <input
              value={caption[locale] ?? ''}
              maxLength={140}
              lang={locale}
              dir={dirOf(locale)}
              onChange={(e) => setCaption((c) => ({ ...c, [locale]: e.target.value }))}
              className="h-9 w-56 rounded-md border border-input px-2 text-sm"
            />
          </label>
        ))}
        <label className="grid gap-1 text-xs">
          {copy.vehicle}
          <select
            value={vehicle}
            onChange={(e) => setVehicle(e.target.value as VehicleId | '')}
            className="h-9 rounded-md border border-input px-2 text-sm"
          >
            <option value="">{copy.noVehicle}</option>
            {VEHICLE_IDS.map((v) => (
              <option key={v} value={v}>
                {vehicleNames[v] ?? VEHICLES[v].label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline" disabled={!dirty || pending}>
          {pending ? settingsCopy.saving : settingsCopy.save}
        </Button>
      </form>
      <div className="flex gap-1">
        <Button
          type="button"
          variant="ghost"
          disabled={first || busy}
          onClick={() => onMove(-1)}
          aria-label={copy.moveUp}
        >
          ↑
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={last || busy}
          onClick={() => onMove(1)}
          aria-label={copy.moveDown}
        >
          ↓
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={busy || pending}
          onClick={() => {
            if (!window.confirm(copy.confirmDelete)) return;
            startTransition(async () => {
              await deleteGalleryImageAction(image.id);
            });
          }}
        >
          {copy.delete}
        </Button>
      </div>
    </li>
  );
}
