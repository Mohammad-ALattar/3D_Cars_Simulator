import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    },
  },
  {
    // Better Auth internals are allowed in exactly one module (see its header comment).
    ignores: ['src/lib/invitations/credential-user.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@better-auth/core', '@better-auth/core/*'],
              message:
                'Use src/lib/invitations/credential-user.ts; @better-auth/core is internal API.',
            },
          ],
        },
      ],
    },
  },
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
    'public/basis/**', // three's Basis transcoder, vendored by pnpm assets:build
  ]),
]);
