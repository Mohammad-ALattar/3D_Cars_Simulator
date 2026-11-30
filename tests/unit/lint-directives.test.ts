import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Every ESLint disable directive says why (docs/ENGINEERING.md §2): `eslint-disable… rule -- reason`.
 * A directive without a reason hides a rule silently; this keeps each exception reviewable.
 */
const ROOT = join(__dirname, '..', '..');
const DIRS = ['src', 'scripts', 'tests'];
const SKIP = new Set(['node_modules', '.next']);

function* sourceFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(path);
    else if (/\.(ts|tsx|mts|mjs|js)$/.test(entry.name)) yield path;
  }
}

/** A disable directive (block, line or next-line) in a comment, with the text after it. */
const DIRECTIVE = /(?:\/\/|\/\*)\s*eslint-disable(?:-next-line|-line)?\b([^\n]*)/g;

function directivesWithoutReason(source: string): string[] {
  const missing: string[] = [];
  for (const match of source.matchAll(DIRECTIVE)) {
    const rest = (match[1] ?? '').replace(/\*\/.*$/, '');
    if (!/\s--\s+\S/.test(rest)) missing.push(match[0].trim());
  }
  return missing;
}

describe('eslint disable directives', () => {
  it('detects a directive without a reason', () => {
    // Built by concatenation so this file doesn't contain the directives it tests.
    const off = 'eslint-' + 'disable';
    expect(directivesWithoutReason(`// ${off}-next-line no-console`)).toHaveLength(1);
    expect(directivesWithoutReason(`{/* ${off}-next-line x */}`)).toHaveLength(1);
    expect(directivesWithoutReason(`/* ${off} x -- because */`)).toEqual([]);
    expect(directivesWithoutReason(`// ${off}-next-line x -- because y`)).toEqual([]);
  });

  it('every directive in src, scripts and tests has a reason', () => {
    const offenders = DIRS.flatMap((dir) =>
      [...sourceFiles(join(ROOT, dir))].flatMap((file) =>
        directivesWithoutReason(readFileSync(file, 'utf8')).map(
          (d) => `${relative(ROOT, file)}: ${d}`,
        ),
      ),
    );
    expect(offenders).toEqual([]);
  });
});
