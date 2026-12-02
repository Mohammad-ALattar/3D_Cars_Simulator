import 'server-only';

import { env, type Env } from '@/env';

import { createLocalDriver } from './local';
import { createR2Driver } from './r2';
import { type StorageDriver } from './types';

/**
 * R2 when configured; otherwise the local driver, which exists only outside production (env.ts
 * refuses to boot a production build without R2, and the local driver throws there too).
 */
export function selectStorageDriver(e: Env): StorageDriver {
  const {
    R2_ACCOUNT_ID: accountId,
    R2_ACCESS_KEY_ID: accessKeyId,
    R2_SECRET_ACCESS_KEY: secretAccessKey,
    R2_BUCKET: bucket,
    R2_PUBLIC_URL: publicUrl,
  } = e;
  if (accountId && accessKeyId && secretAccessKey && bucket && publicUrl) {
    return createR2Driver({ accountId, accessKeyId, secretAccessKey, bucket, publicUrl });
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
