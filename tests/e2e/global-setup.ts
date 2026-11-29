import { execFileSync } from 'node:child_process';

import { E2E_ADMIN } from './fixtures';

/** Seeds the demo tenant and the e2e super admin (both idempotent). Migrations run beforehand. */
export default function globalSetup() {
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
