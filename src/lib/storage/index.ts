import 'server-only';

import { env, R2_KEYS, type Env } from '@/env';

import { createLocalDriver } from './local';
import { createR2Driver } from './r2';
import { type StorageDriver } from './types';

/**
 * R2 when configured; otherwise the local driver, which exists only outside production (env.ts
 * refuses to boot a production build without R2, and the local driver throws there too).
 */
export function selectStorageDriver(e: Env): StorageDriver {
  if (R2_KEYS.every((k) => e[k] !== undefined)) {
    return createR2Driver({
      accountId: e.R2_ACCOUNT_ID!,
      accessKeyId: e.R2_ACCESS_KEY_ID!,
      secretAccessKey: e.R2_SECRET_ACCESS_KEY!,
      bucket: e.R2_BUCKET!,
      publicUrl: e.R2_PUBLIC_URL!,
    });
  }
  return createLocalDriver({
    nodeEnv: e.NODE_ENV,
    secret: e.BETTER_AUTH_SECRET,
    origin: e.BETTER_AUTH_URL,
  });
}

let driver: StorageDriver | undefined;
export function getStorage(): StorageDriver {
  driver ??= selectStorageDriver(env);
  return driver;
}

export type { StorageDriver } from './types';
