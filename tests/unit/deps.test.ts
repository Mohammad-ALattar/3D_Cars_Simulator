import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

describe('Better Auth pins (internal API in src/lib/invitations/credential-user.ts)', () => {
  it('pins better-auth, @better-auth/core and the auth CLI to the exact same version', () => {
    const core = pkg.dependencies['@better-auth/core'];
    expect(core).toMatch(/^\d+\.\d+\.\d+$/); // exact, no ^ or ~
    expect(pkg.dependencies['better-auth']).toBe(core);
    expect(pkg.devDependencies['auth']).toBe(core);
  });
});
