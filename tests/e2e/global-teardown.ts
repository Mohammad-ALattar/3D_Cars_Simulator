import { existsSync, readFileSync } from 'node:fs';

import { CSP_CANARY_HOST, CSP_REPORT_FILE } from './fixtures';

/**
 * Zero CSP violations across the whole e2e run (docs/ENGINEERING.md §3). The dev server appends every
 * report it receives to CSP_REPORT_FILE (src/app/api/csp-report/route.ts); any line fails the run,
 * except the deliberate canary of security-headers.spec.ts (which proves reports arrive at all).
 */
export default function globalTeardown() {
  if (!existsSync(CSP_REPORT_FILE)) return;
  const lines = readFileSync(CSP_REPORT_FILE, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '' && !line.includes(CSP_CANARY_HOST));
  if (lines.length) {
    const unique = [...new Set(lines)];
    throw new Error(
      `${lines.length} CSP violation report(s) during the e2e run (${unique.length} distinct):\n${unique.join('\n')}`,
    );
  }
}
