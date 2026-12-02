'use client';

import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useRef, useState } from 'react';

import { siteMessages } from '@/i18n/messages/site';
import { DirectionalIcon } from '@/components/directional-icon';
import { useLocale, useMessages } from '@/i18n/client';
import { dirOf } from '@/i18n/locales';

export interface GalleryItem {
  id: string;
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  caption: string | null;
}

/**
 * Photo grid with a lightbox on the native <dialog> (Esc closes, focus returns to the opener,
 * the rest of the page is inert). Arrow keys move between photos.
 */
export function GalleryGrid({ items }: { items: GalleryItem[] }) {
  const siteCopy = useMessages(siteMessages);
  const copy = siteCopy.galleryPage;
  // Arrow keys follow reading direction: in right-to-left pages, ArrowLeft is the next photo.
  const forward = dirOf(useLocale()) === 'rtl' ? -1 : 1;
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const current = items[index];

  const open = (i: number) => {
    setIndex(i);
    dialog.current?.showModal();
  };
  const step = (delta: number) => setIndex((i) => (i + delta + items.length) % items.length);

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="gallery-grid">
        {items.map((item, i) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => open(i)}
              aria-label={item.caption ?? copy.open(i + 1)}
              className="block aspect-[4/3] w-full overflow-hidden rounded-[var(--radius)] border border-white/10 bg-studio-surface-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- R2-hosted WebP thumbnails */}
              <img
                src={item.thumbUrl}
                alt=""
                width={400}
                height={Math.round((400 * item.height) / Math.max(1, item.width))}
                loading="lazy"
                className="size-full object-cover"
              />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        aria-label={current?.caption ?? copy.photo(index + 1, items.length)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') step(forward);
          if (e.key === 'ArrowLeft') step(-forward);
        }}
        className="m-auto max-h-[92dvh] max-w-[92vw] overflow-visible bg-transparent p-0 text-studio-text backdrop:bg-black/85"
        data-testid="gallery-dialog"
      >
        {current && (
          <figure className="grid gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- R2-hosted WebP */}
            <img
              src={current.url}
              alt={current.caption ?? ''}
              width={current.width}
              height={current.height}
              className="max-h-[80dvh] w-auto rounded-lg object-contain"
            />
            <figcaption className="flex items-center justify-between gap-4 text-sm">
              <span>{current.caption ?? copy.photo(index + 1, items.length)}</span>
              <span className="flex gap-2">
                {items.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => step(-1)}
                      aria-label={copy.previous}
                      className="grid size-10 place-items-center rounded-full border border-white/20"
                    >
                      <DirectionalIcon icon={ChevronLeft} className="size-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => step(1)}
                      aria-label={copy.next}
                      className="grid size-10 place-items-center rounded-full border border-white/20"
                    >
                      <DirectionalIcon icon={ChevronRight} className="size-5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => dialog.current?.close()}
                  aria-label={copy.close}
                  className="grid size-10 place-items-center rounded-full border border-white/20"
                  autoFocus
                >
                  <X aria-hidden className="size-5" />
                </button>
              </span>
            </figcaption>
          </figure>
        )}
      </dialog>
    </>
  );
}
