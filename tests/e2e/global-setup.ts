import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';

import { CSP_REPORT_FILE, E2E_ADMIN } from './fixtures';

/** Seeds the demo tenant and the e2e super admin (both idempotent). Migrations run beforehand. */
export default function globalSetup() {
  // A fresh CSP report file per run (global-teardown.ts fails the run on any report).
  rmSync(CSP_REPORT_FILE, { force: true });
  mkdirSync(dirname(CSP_REPORT_FILE), { recursive: true });

  // Node + tsx loader directly (no shell), so arguments are passed verbatim on every OS.
  const run = (script: string, args: string[] = []) =>
    execFileSync(
      process.execPath,
      ['--env-file-if-exists=.env.local', '--import', 'tsx', script, ...args],
      { stdio: 'inherit' },
    );

  run('scripts/seed.ts');
  run('tests/e2e/seed-fixtures.ts');
  run('scripts/admin-create.ts', [
    '--email',
    E2E_ADMIN.email,
    '--name',
    'E2E Admin',
    '--password',
    E2E_ADMIN.password,
  ]);
}
