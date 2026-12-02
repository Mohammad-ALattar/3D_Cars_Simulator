import 'server-only';

import { join } from 'node:path';

import sharp from 'sharp';

import { dirOf, type Locale } from '@/i18n/locales';

/**
 * Share images (Open Graph) for the platform and tenant sites, 1200 × 630 PNG. The text is drawn
 * by sharp (libvips + Pango, with HarfBuzz shaping) from an embedded font, so Arabic is joined and
 * ordered right to left: next/og (Satori) lays Arabic words out left to right with uneven spacing.
 * IBM Plex Sans Arabic also covers Latin, so both locales share one look (ASSETS.md).
 */
export const CARD = { width: 1200, height: 630, padding: 72 } as const;
const FONT_FILE = join(process.cwd(), 'assets', 'fonts', 'IBMPlexSansArabic-SemiBold.ttf');
const FONT = 'IBM Plex Sans Arabic SemiBold';

const escapeMarkup = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** One text block as a transparent PNG, wrapped at `width` (start-aligned in its direction). */
async function textLayer(text: string, size: number, width: number, color: string) {
  const image = sharp({
    text: {
      text: `<span foreground="${color}">${escapeMarkup(text)}</span>`,
      font: `${FONT} ${size}`,
      fontfile: FONT_FILE,
      width,
      // Pango mirrors alignment for right-to-left paragraphs: "left" is the start side.
      align: 'left',
      rgba: true,
      dpi: 72,
      wrap: 'word',
    },
  });
  const buffer = await image.png().toBuffer();
  const { width: w = 0, height: h = 0 } = await sharp(buffer).metadata();
  return { buffer, width: w, height: h };
}

export interface ShareCard {
  /** Small title at the top (platform or shop name). */
  title: string;
  /** Large headline at the bottom. */
  headline: string;
  /** Accent bar colour (validated hex). */
  accent: string;
  locale: Locale;
}

export async function renderShareCard(card: ShareCard): Promise<Buffer> {
  const { width, height, padding } = CARD;
  const rtl = dirOf(card.locale) === 'rtl';
  const background = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#0b0c0e"/><stop offset="0.6" stop-color="#14161a"/>
        <stop offset="1" stop-color="#0b0c0e"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
    </svg>`,
  );
  const title = await textLayer(card.title, 40, width - 2 * padding, '#f4f5f7');
  const headline = await textLayer(card.headline, 64, 960, '#f4f5f7');
  const bar = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="8"><rect width="96" height="8" rx="4" fill="${card.accent}"/></svg>`,
  );
  // Blocks hug the start side: left in English, right in Arabic.
  const x = (w: number) => (rtl ? width - padding - w : padding);
  const headlineTop = height - padding - headline.height;
  return sharp(background)
    .composite([
      { input: title.buffer, left: x(title.width), top: padding },
      { input: bar, left: x(96), top: headlineTop - 24 - 8 },
      { input: headline.buffer, left: x(headline.width), top: headlineTop },
    ])
    .png()
    .toBuffer();
}
