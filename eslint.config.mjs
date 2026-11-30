import { readdirSync } from 'node:fs';

import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

/**
 * Feature boundaries (docs/ENGINEERING.md §1). A feature is a folder in src/features. A folder with
 * no files of its own is a namespace, and its sub-folders are the features (dashboard/leads,
 * dashboard/settings). Outside a feature, only its root files may be imported: sub-folders are private.
 */
const FEATURES_DIR = new URL('./src/features/', import.meta.url);
const features = readdirSync(FEATURES_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((dir) => {
    const children = readdirSync(new URL(`${dir.name}/`, FEATURES_DIR), { withFileTypes: true });
    const isNamespace = children.every((child) => child.isDirectory());
    return isNamespace ? children.map((child) => `${dir.name}/${child.name}`) : [dir.name];
  });

const boundaryPattern = (feature) => ({
  group: [`@/features/${feature}/*/**`],
  message: `Import ${feature} through its root files (sub-folders are private). See docs/ENGINEERING.md §1.`,
});

const betterAuthPattern = {
  group: ['@better-auth/core', '@better-auth/core/*'],
  message: 'Use src/lib/invitations/credential-user.ts; @better-auth/core is internal API.',
};

const restrictedImports = (patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });
const CREDENTIAL_USER = 'src/lib/invitations/credential-user.ts';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
      // next/image by default; the documented exceptions carry a reasoned disable.
      '@next/next/no-img-element': 'error',
    },
  },
  {
    // A truly safe `x!` needs `// eslint-disable-next-line … -- reason` (tests/unit/lint-directives.test.ts).
    files: ['src/**', 'scripts/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'error' },
  },
  {
    // Secrets and server settings come from src/env.ts (zod-validated). Build-time flags only here.
    files: ['src/**'],
    ignores: ['src/env.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.object.name='process'][object.property.name='env'][property.name!=/^(NODE_ENV|NEXT_RUNTIME|VERCEL_ENV|NEXT_PUBLIC_\\w+)$/]",
          message: 'Read settings through src/env.ts (docs/ENGINEERING.md §3).',
        },
        {
          selector:
            "MemberExpression[object.name='process'][property.name='env']:not(MemberExpression > MemberExpression.object)",
          message: 'Do not pass process.env around; read settings through src/env.ts.',
        },
      ],
    },
  },
  // Import restrictions: one combined pattern list per location (flat config replaces, not merges).
  {
    files: ['src/**'],
    ignores: ['src/features/**', CREDENTIAL_USER],
    rules: restrictedImports([betterAuthPattern, ...features.map(boundaryPattern)]),
  },
  {
    files: [CREDENTIAL_USER],
    rules: restrictedImports(features.map(boundaryPattern)),
  },
  ...features.map((feature) => ({
    files: [`src/features/${feature}/**`],
    rules: restrictedImports([
      betterAuthPattern,
      ...features.filter((other) => other !== feature).map(boundaryPattern),
    ]),
  })),
  {
    // Email templates render standalone HTML documents, not Next pages.
    files: ['src/lib/email/templates/**'],
    rules: { '@next/next/no-head-element': 'off' },
  },
  {
    // CLI scripts print to stdout by design.
    files: ['scripts/**'],
    rules: { 'no-console': 'off' },
  },
  globalIgnores([
    'legacy/**', // read-only reference, never linted
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'drizzle/**',
    'playwright-report/**',
    'test-results/**',
  ]),
]);
