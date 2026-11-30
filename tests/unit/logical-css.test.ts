import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * RTL needs logical CSS (docs/ENGINEERING.md §5): ms/me/ps/pe, start-/end-, text-start/end,
 * border-s/e, rounded-s/e. A physical class is allowed only with `rtl-ok: <reason>` on its line or
 * the line above (e.g. an off-screen honeypot).
 *
 * Enforced since Phase 4 step 5 (the existing classes were converted).
 */
const ENFORCE = true;

const ROOT = join(__dirname, '..', '..');

function* tsxFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* tsxFiles(path);
    else if (entry.name.endsWith('.tsx')) yield path;
  }
}

/** Physical Tailwind utilities (with optional variants like `md:` or `-` for negatives). */
const PHYSICAL =
  /(?<=^|[\s"'`{(:])-?(?:(?:ml|mr|pl|pr|scroll-ml|scroll-mr|scroll-pl|scroll-pr)-\S|(?:left|right)-\S|text-(?:left|right)\b|border-[lr](?:\b|-)|rounded-[lr](?:\b|-)|rounded-(?:tl|tr|bl|br)(?:\b|-)|space-x-)/;

function physicalClasses(source: string): { line: number; text: string }[] {
  const lines = source.split('\n');
  return lines.flatMap((text, i) => {
    if (/^\s*(\/\/|\/\*|\*)/.test(text) || !PHYSICAL.test(text)) return []; // comments are prose
    if (text.includes('rtl-ok:') || (lines[i - 1] ?? '').includes('rtl-ok:')) return [];
    return [{ line: i + 1, text: text.trim() }];
  });
}

describe('logical CSS (RTL)', () => {
  it('detects physical classes and honours rtl-ok', () => {
    expect(physicalClasses('<div className="ml-2 pt-1" />')).toHaveLength(1);
    expect(physicalClasses('<div className="md:pr-4" />')).toHaveLength(1);
    expect(physicalClasses('<th className="text-left">')).toHaveLength(1);
    expect(physicalClasses('<div className="border-l" />')).toHaveLength(1);
    expect(physicalClasses('<div className="absolute -left-[9999px]" />')).toHaveLength(1);
    expect(physicalClasses('<div className="ms-2 pe-4 start-0 text-start border-s" />')).toEqual(
      [],
    );
    expect(physicalClasses('<div className="rounded-lg border-lime-500 text-lg" />')).toEqual([]);
    expect(physicalClasses('// rtl-ok: honeypot\n<div className="-left-[9999px]" />')).toEqual([]);
  });

  it(
    ENFORCE ? 'src uses logical CSS only' : 'reports physical classes in src (report-only)',
    () => {
      const hits = [...tsxFiles(join(ROOT, 'src'))].flatMap((file) =>
        physicalClasses(readFileSync(file, 'utf8')).map(
          (h) => `${relative(ROOT, file).split('\\').join('/')}:${h.line}  ${h.text}`,
        ),
      );
      if (ENFORCE) expect(hits).toEqual([]);
      else if (hits.length)
        console.info(
          `[logical-css] ${hits.length} physical classes (report-only):\n${hits.join('\n')}`,
        );
    },
  );
});
