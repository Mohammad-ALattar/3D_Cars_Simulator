import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { env } from '@/env';
import { isTmpKey, isValidKey } from '@/lib/storage/keys';
import { LOCAL_UPLOADS_DIR, verifyDevUpload } from '@/lib/storage/local';

/**
 * Development-only stand-in for R2's presigned PUT and public GET (local upload driver).
 * Always a 404 in production builds, whatever the configuration.
 */
const DISABLED = process.env.NODE_ENV === 'production';
const notFound = () => new Response('Not found', { status: 404 });

type Ctx = { params: Promise<{ key: string[] }> };
const keyOf = async (ctx: Ctx) => (await ctx.params).key.join('/');

/**
 * Tenant sites upload cross-origin (shared-design snapshots from {slug}.<root>), as they do to R2
 * in production, whose bucket CORS rule allows the PUT (PLAN §13). Here: the platform origin and
 * its subdomains.
 */
function cors(request: Request): Record<string, string> {
  const from = request.headers.get('origin');
  if (!from) return {};
  const root = env.PLATFORM_ROOT_DOMAIN.split(':')[0] ?? '';
  let host = '';
  try {
    host = new URL(from).hostname;
  } catch {
    return {};
  }
  if (host !== root && !host.endsWith(`.${root}`)) return {};
  return {
    'Access-Control-Allow-Origin': from,
    'Access-Control-Allow-Methods': 'PUT',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export function OPTIONS(request: Request) {
  if (DISABLED) return notFound();
  return new Response(null, { status: 204, headers: cors(request) });
}
const fileOf = (key: string) => path.join(LOCAL_UPLOADS_DIR, ...key.split('/'));

export async function PUT(request: Request, ctx: Ctx) {
  if (DISABLED) return notFound();
  const key = await keyOf(ctx);
  const q = new URL(request.url).searchParams;
  const signed = {
    key,
    exp: Number(q.get('exp')),
    len: Number(q.get('len')),
    type: q.get('type') ?? '',
    sig: q.get('sig') ?? '',
  };
  // Same rules R2 applies to a presigned PUT: signature, expiry, exact type and size.
  const headers = cors(request);
  if (!verifyDevUpload(env.BETTER_AUTH_SECRET, signed)) {
    return new Response('Forbidden', { status: 403, headers });
  }
  if (request.headers.get('content-type') !== signed.type) {
    return new Response('Content-Type mismatch', { status: 403, headers });
  }
  const body = Buffer.from(await request.arrayBuffer());
  if (body.byteLength !== signed.len) {
    return new Response('Size mismatch', { status: 403, headers });
  }
  const file = fileOf(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
  return new Response(null, { status: 200, headers });
}

export async function GET(_request: Request, ctx: Ctx) {
  if (DISABLED) return notFound();
  const key = await keyOf(ctx);
  // Only processed images are public; tmp/ uploads are never served.
  if (!isValidKey(key) || isTmpKey(key)) return notFound();
  try {
    const body = await readFile(fileOf(key));
    return new Response(new Uint8Array(body), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store' },
    });
  } catch {
    return notFound();
  }
}
