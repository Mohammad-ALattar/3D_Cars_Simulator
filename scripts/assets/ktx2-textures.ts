/**
 * KTX2 (Basis Universal) textures for the model pipeline (PLAN §9). Textures stay compressed on the
 * GPU: smaller uploads and memory than WebP, which the browser decodes to raw RGBA.
 * - Normal maps → UASTC + zstd (keeps fine detail; ETC1S blocks show on normals). RGB normals, not
 *   `--normal-mode` (two-channel), which three's standard materials do not decode.
 * - Everything else (base colour, ORM, emissive, …) → ETC1S (BasisLZ).
 * - Colour slots are sRGB, data slots linear. Opaque images are encoded without alpha (an ETC1S
 *   alpha slice almost doubles the size).
 *
 * Encoder: Khronos KTX-Software `ktx create` (v4.x), a dev-machine tool (not an npm dependency).
 * Set KTX_BIN to the executable if it is not on PATH. See README.md.
 */
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { type Document, type Texture } from '@gltf-transform/core';
import { KHRTextureBasisu } from '@gltf-transform/extensions';
import { listTextureSlots } from '@gltf-transform/functions';
import sharp from 'sharp';

const run = promisify(execFile);
const KTX = process.env.KTX_BIN ?? 'ktx';

/** glTF slots whose texels are colours (sRGB). Everything else is data (linear). */
const COLOR_SLOTS = new Set([
  'baseColorTexture',
  'emissiveTexture',
  'sheenColorTexture',
  'specularColorTexture',
  'diffuseTexture',
]);

/** ETC1S quality (1–255) and effort (0–6); UASTC quality (0–4). */
export const KTX2_SETTINGS = { etc1sQuality: 128, etc1sEffort: 5, uastcQuality: 3, zstd: 18 };

export class KtxToolError extends Error {}

export async function checkKtxTool(): Promise<string> {
  try {
    const { stdout } = await run(KTX, ['--version']);
    const version = stdout.trim();
    if (!/\bv4\./.test(version))
      throw new KtxToolError(`Expected KTX-Software v4.x, got "${version}".`);
    return version;
  } catch (error) {
    if (error instanceof KtxToolError) throw error;
    throw new KtxToolError(
      `KTX-Software "ktx" not found (${KTX}). Install v4.x from ` +
        'https://github.com/KhronosGroup/KTX-Software/releases and put it on PATH or set KTX_BIN.',
    );
  }
}

export interface Ktx2Result {
  count: number;
  etc1s: number;
  uastc: number;
  bytesBefore: number;
  bytesAfter: number;
}

export async function encodeTexturesKtx2(doc: Document): Promise<Ktx2Result> {
  const textures = doc.getRoot().listTextures();
  const result: Ktx2Result = { count: 0, etc1s: 0, uastc: 0, bytesBefore: 0, bytesAfter: 0 };
  if (!textures.length) return result;

  const dir = await mkdtemp(path.join(tmpdir(), 'ktx2-'));
  try {
    for (const [i, texture] of textures.entries()) {
      const image = texture.getImage();
      if (!image || texture.getMimeType() === 'image/ktx2') continue;
      const ktx = await encode(texture, image, path.join(dir, String(i)));
      result.count++;
      result[ktx.mode]++;
      result.bytesBefore += image.byteLength;
      result.bytesAfter += ktx.bytes.byteLength;
      texture.setImage(ktx.bytes).setMimeType('image/ktx2');
      const ext = path.extname(texture.getURI());
      if (ext) texture.setURI(texture.getURI().slice(0, -ext.length) + '.ktx2');
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  return result;
}

async function encode(texture: Texture, image: Uint8Array, base: string) {
  const slots = listTextureSlots(texture);
  const color = slots.some((s) => COLOR_SLOTS.has(s));
  const data = slots.some((s) => !COLOR_SLOTS.has(s));
  if (color && data)
    throw new KtxToolError(
      `Texture "${texture.getName()}" is used as colour and data (${slots.join(', ')}); split it first.`,
    );
  const mode: 'etc1s' | 'uastc' = slots.includes('normalTexture') ? 'uastc' : 'etc1s';

  const input = sharp(image);
  const { isOpaque } = await input.stats();
  const png = `${base}.png`;
  const out = `${base}.ktx2`;
  await writeFile(png, await input.png().toBuffer());

  const channels = isOpaque ? 'R8G8B8' : 'R8G8B8A8';
  const args = [
    'create',
    '--format',
    `${channels}_${color ? 'SRGB' : 'UNORM'}`,
    '--assign-tf',
    color ? 'srgb' : 'linear',
    '--generate-mipmap',
    ...(mode === 'uastc'
      ? ['--encode', 'uastc', '--uastc-quality', String(KTX2_SETTINGS.uastcQuality)]
      : [
          '--encode',
          'basis-lz',
          '--qlevel',
          String(KTX2_SETTINGS.etc1sQuality),
          '--clevel',
          String(KTX2_SETTINGS.etc1sEffort),
        ]),
    ...(mode === 'uastc' ? ['--zstd', String(KTX2_SETTINGS.zstd)] : []),
    png,
    out,
  ];
  try {
    await run(KTX, args);
  } catch (error) {
    const stderr = (error as { stderr?: string }).stderr ?? String(error);
    throw new KtxToolError(`ktx create failed for "${texture.getName()}": ${stderr.trim()}`);
  }
  return { mode, bytes: new Uint8Array(await readFile(out)) };
}
