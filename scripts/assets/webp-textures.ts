/**
 * WebP textures for the model pipeline (PLAN §9, 2026-11-30: replaces KTX2/Basis). WebP needs no
 * decoder download: the browser decodes it off the main thread, which starts the 3D view ~0.5 s
 * sooner on 4G than KTX2 + the Basis transcoder. Cost: textures are RGBA8 on the GPU (coupe ≈ 36 MB
 * vs ≈ 9 MB for BC7), accepted in PLAN §9.
 *
 * Encoder: sharp (via gltf-transform's textureCompress), quality 80, no resizing.
 */
import { type Document } from '@gltf-transform/core';
import { textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';

export const WEBP_SETTINGS = { quality: 80 } as const;

export interface WebpResult {
  count: number;
  bytesBefore: number;
  bytesAfter: number;
}

const imageBytes = (doc: Document) =>
  doc
    .getRoot()
    .listTextures()
    .reduce((sum, t) => sum + (t.getImage()?.byteLength ?? 0), 0);

export async function encodeTexturesWebp(doc: Document): Promise<WebpResult> {
  const bytesBefore = imageBytes(doc);
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: WEBP_SETTINGS.quality }),
  );
  return { count: doc.getRoot().listTextures().length, bytesBefore, bytesAfter: imageBytes(doc) };
}
