/**
 * Dependency audit gate (docs/ENGINEERING.md §3): `pnpm audit --audit-level=high`, minus the
 * advisories allowlisted in audit-allowlist.json. Each entry needs a reason and an expiry date; an
 * expired entry fails the gate, so an exception is re-reviewed instead of living forever.
 *
 * Usage: pnpm audit:check
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

import { z } from 'zod';

const allowlist = z
  .array(
    z.object({
      ghsa: z.string().regex(/^GHSA(-[0-9a-z]{4}){3}$/),
      reason: z.string().min(10),
      expires: z.iso.date(),
    }),
  )
  .parse(JSON.parse(readFileSync(new URL('../../audit-allowlist.json', import.meta.url), 'utf8')));

const today = new Date().toISOString().slice(0, 10);
const expired = allowlist.filter((entry) => entry.expires < today);
if (expired.length) {
  console.error('Expired audit allowlist entries (re-review or remove them):');
  for (const e of expired) console.error(`  ${e.ghsa} (expired ${e.expires}): ${e.reason}`);
  process.exit(1);
}

const args = ['audit', '--audit-level=high', ...allowlist.flatMap((e) => ['--ignore', e.ghsa])];
const result = spawnSync('pnpm', args, { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(result.status ?? 1);
