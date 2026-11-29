import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { isValidKey } from './keys';
import { type StorageDriver } from './types';

/**
 * Development-only stand-in for R2: files under .uploads/, uploads through the dev-only route
 * /api/dev-uploads (same two-call flow as R2: presigned PUT, then server finalize).
 * Refuses to exist in production (like the dev mail transport).
 */
export const LOCAL_UPLOADS_DIR = path.join(process.cwd(), '.uploads');
export const DEV_UPLOADS_ROUTE = '/api/dev-uploads';

export function assertNotProduction(nodeEnv: string | undefined) {
  if (nodeEnv === 'production') {
    throw new Error('The local upload driver is development-only; configure R2 in production.');
  }
}

/** Signature of a dev upload URL: key, expiry, exact size and type. */
export function signDevUpload(
  secret: string,
  p: { key: string; exp: number; len: number; type: string },
) {
  return createHmac('sha256', secret)
    .update(`${p.key}\n${p.exp}\n${p.len}\n${p.type}`)
    .digest('hex');
}

export function verifyDevUpload(
  secret: string,
  p: { key: string; exp: number; len: number; type: string; sig: string },
  now = Date.now(),
): boolean {
  if (!isValidKey(p.key) || !Number.isFinite(p.exp) || p.exp < now) return false;
  const expected = Buffer.from(signDevUpload(secret, p), 'hex');
  const given = Buffer.from(p.sig, 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const fileOf = (key: string) => {
  if (!isValidKey(key)) throw new Error(`Invalid storage key: ${key}`);
  return path.join(LOCAL_UPLOADS_DIR, ...key.split('/'));
};

export function createLocalDriver({
  nodeEnv,
  secret,
  origin,
}: {
  nodeEnv: string | undefined;
  secret: string;
  /** Platform origin the dev route is served from. */
  origin: string;
}): StorageDriver {
  assertNotProduction(nodeEnv);
  const base = `${origin.replace(/\/$/, '')}${DEV_UPLOADS_ROUTE}`;
  return {
    name: 'local',
    async presignPut(key, { contentType, contentLength, expiresInSeconds }) {
      const exp = Date.now() + expiresInSeconds * 1000;
      const sig = signDevUpload(secret, { key, exp, len: contentLength, type: contentType });
      const qs = new URLSearchParams({
        exp: String(exp),
        len: String(contentLength),
        type: contentType,
        sig,
      });
      return {
        url: `${base}/${key}?${qs.toString()}`,
        headers: { 'Content-Type': contentType },
        expiresAt: new Date(exp),
      };
    },
    async get(key) {
      try {
        return await readFile(fileOf(key));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
    async put(key, body) {
      const file = fileOf(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, body);
    },
    async delete(key) {
      await rm(fileOf(key), { force: true });
    },
    publicUrl: (key) => `${base}/${key}`,
  };
}
