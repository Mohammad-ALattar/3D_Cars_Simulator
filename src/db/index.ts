import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { env } from '@/env';

import * as schema from './schema';

/**
 * node-postgres everywhere (local Docker and Neon). Interactive transactions are required
 * (invitation acceptance), which Neon's HTTP driver does not support.
 * In production DATABASE_URL must be Neon's pooled (-pooler) host, and the pool stays small:
 * every serverless instance opens its own pool.
 */
const globalForDb = globalThis as unknown as { pgPool?: Pool };

const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });

// Reuse the pool across hot reloads in development.
if (env.NODE_ENV !== 'production') globalForDb.pgPool = pool;

export const db = drizzle(pool, { schema });
export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export { pool };
