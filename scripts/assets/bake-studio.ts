/**
 * Bakes the "night studio" lighting (src/features/configurator/engine/studio.ts) at build time
 * (PLAN §6.4, §9): runs the real `buildStudioEnvironment` in headless Chromium on the GPU, reads back
 * every face and mip of the PMREM cube, and writes it as a KTX2 cube (R16G16B16A16_SFLOAT, zstd).
 * RGBA, not RGB9E5: the runtime builds a CompressedCubeTexture, whose raw-upload path and PMREM
 * shader setup (base size, max LOD from image[0].mipmaps) only agree for RGBAFormat.
 * The browser then only uploads a texture: no HDR download, no HDR decode, no PMREM passes.
 *
 * Layout notes (the runtime relies on them):
 * - Rows are stored in GL order (first row = bottom, as `readPixels` returns them); three uploads the
 *   data as is, so the texture is byte-identical to the render-target PMREM.
 * - The cube is stored mirrored in X (+X/-X swapped, every face flipped horizontally). three flips X
 *   for cube textures that are not render targets (WebGLMaterials, envMapRotation), so standard
 *   materials see the same environment as before. Shaders that sample the cube directly (the glass
 *   tint) flip X themselves.
 *
 * Usage: pnpm assets:bake-env
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { constants, zstdCompressSync } from 'node:zlib';

import { chromium } from '@playwright/test';
import {
  KHR_DF_CHANNEL_RGBSDA_ALPHA,
  KHR_DF_CHANNEL_RGBSDA_BLUE,
  KHR_DF_CHANNEL_RGBSDA_GREEN,
  KHR_DF_CHANNEL_RGBSDA_RED,
  KHR_DF_MODEL_RGBSDA,
  KHR_DF_PRIMARIES_BT709,
  KHR_DF_SAMPLE_DATATYPE_FLOAT,
  KHR_DF_SAMPLE_DATATYPE_SIGNED,
  KHR_DF_TRANSFER_LINEAR,
  KHR_SUPERCOMPRESSION_ZSTD,
  createDefaultContainer,
  type KTX2Container,
  VK_FORMAT_R16G16B16A16_SFLOAT,
  write,
} from 'ktx-parse';
import ts from 'typescript';

import { quantizeHalfMantissa } from './half-float';

const ROOT = path.resolve(import.meta.dirname, '../..');
const HDR = path.join(ROOT, 'scripts/assets/sources/studio_small_03_1k.hdr');
const STUDIO_TS = path.join(ROOT, 'src/features/configurator/engine/studio.ts');
const OUT = process.env.BAKE_OUT ?? path.join(ROOT, 'public/env/studio.v3.ktx2');
const PAGE_JS = path.join(ROOT, 'scripts/assets/bake-studio.page.js');
const THREE = path.join(ROOT, 'node_modules/three');
const ORIGIN = 'http://bake.local';
/** Half-float mantissa bits kept in the shipped cube (see quantizeHalfMantissa). */
const ENV_MANTISSA_BITS = 6;

const TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.hdr': 'application/octet-stream',
};

interface BakeResult {
  size: number;
  /** Per level: base64 of the 6 faces' RGBA16F texels, face order +X,-X,+Y,-Y,+Z,-Z. */
  levels: string[];
  renderer: string;
}

async function bake(): Promise<BakeResult> {
  const studioJs = ts.transpileModule(await readFile(STUDIO_TS, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  try {
    const page = await browser.newPage();
    page.on('console', (m) => m.type() === 'error' && console.error('[page]', m.text()));
    await page.route(`${ORIGIN}/**`, async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === '/')
        return route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>`,
        });
      if (url.pathname === '/bake-page.js')
        return route.fulfill({ contentType: TYPES['.js'], body: await readFile(PAGE_JS) });
      if (url.pathname === '/studio.js')
        return route.fulfill({ contentType: TYPES['.js'], body: studioJs });
      if (url.pathname === '/studio.hdr')
        return route.fulfill({ contentType: TYPES['.hdr'], body: await readFile(HDR) });
      if (url.pathname.startsWith('/three/')) {
        const file = path.join(THREE, url.pathname.slice('/three/'.length));
        return route.fulfill({
          contentType: TYPES[path.extname(file)] ?? 'application/octet-stream',
          body: await readFile(file),
        });
      }
      return route.fulfill({ status: 404 });
    });
    await page.goto(`${ORIGIN}/`);

    return (await page.evaluate("import('/bake-page.js').then((m) => m.bake())")) as BakeResult;
  } finally {
    await browser.close();
  }
}

function container(size: number, levels: Uint8Array[]): KTX2Container {
  const c = createDefaultContainer();
  c.vkFormat = VK_FORMAT_R16G16B16A16_SFLOAT;
  c.typeSize = 2;
  c.pixelWidth = size;
  c.pixelHeight = size;
  c.pixelDepth = 0;
  c.layerCount = 0;
  c.faceCount = 6;
  c.levelCount = levels.length;
  c.supercompressionScheme = KHR_SUPERCOMPRESSION_ZSTD;
  c.levels = levels.map((data) => ({
    levelData: new Uint8Array(
      zstdCompressSync(data, { params: { [constants.ZSTD_c_compressionLevel]: 19 } }),
    ),
    uncompressedByteLength: data.byteLength,
  }));
  // Data format descriptor for R16G16B16A16_SFLOAT (KTX 2.0 spec: float samples, -1.0/1.0 bounds).
  const sample = (channel: number, index: number) => ({
    bitOffset: index * 16,
    bitLength: 15, // stored as length - 1
    channelType: channel | KHR_DF_SAMPLE_DATATYPE_FLOAT | KHR_DF_SAMPLE_DATATYPE_SIGNED,
    samplePosition: [0, 0, 0, 0],
    sampleLower: 0xbf800000, // -1.0f
    sampleUpper: 0x3f800000, // 1.0f
  });
  c.dataFormatDescriptor[0] = {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- a KTX2 container always has one data format descriptor
    ...c.dataFormatDescriptor[0]!,
    colorModel: KHR_DF_MODEL_RGBSDA,
    colorPrimaries: KHR_DF_PRIMARIES_BT709,
    transferFunction: KHR_DF_TRANSFER_LINEAR,
    flags: 0,
    texelBlockDimension: [0, 0, 0, 0],
    bytesPlane: [8, 0, 0, 0, 0, 0, 0, 0],
    samples: [
      sample(KHR_DF_CHANNEL_RGBSDA_RED, 0),
      sample(KHR_DF_CHANNEL_RGBSDA_GREEN, 1),
      sample(KHR_DF_CHANNEL_RGBSDA_BLUE, 2),
      sample(KHR_DF_CHANNEL_RGBSDA_ALPHA, 3),
    ],
  };
  c.keyValue = { KTXwriter: 'scripts/assets/bake-studio.ts', KTXorientation: 'ru' };
  return c;
}

const MANTISSA_BITS = Number(process.env.BAKE_MANTISSA_BITS ?? ENV_MANTISSA_BITS);
const SKIP_LEVELS = Number(process.env.BAKE_SKIP_LEVELS ?? 0);

const result = await bake();
const levels = result.levels
  .slice(SKIP_LEVELS)
  .map((b64) => new Uint8Array(Buffer.from(b64, 'base64')));
for (const level of levels)
  quantizeHalfMantissa(
    new Uint16Array(level.buffer, level.byteOffset, level.byteLength / 2),
    MANTISSA_BITS,
  );
const bytes = write(container(result.size >> SKIP_LEVELS, levels));
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, bytes);
const raw = levels.reduce((n, l) => n + l.byteLength, 0);
console.log(
  `${path.relative(ROOT, OUT)}: ${result.size}px cube, ${levels.length} levels, ` +
    `${(raw / 1024).toFixed(0)} KiB raw → ${(bytes.byteLength / 1024).toFixed(0)} KiB (zstd). ` +
    `Baked on ${result.renderer}.`,
);
