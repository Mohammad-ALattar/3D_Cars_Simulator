import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Server/client boundaries (docs/ENGINEERING.md §1, §4), checked on the real import graph:
 * 1. No client component reaches server-only code (DB, env, email, storage drivers, auth, or any
 *    module marked `import 'server-only'`). Server actions (`'use server'`) are references, not
 *    bundled code, so the walk stops there.
 * 2. A feature's `index.ts` stays light: no three.js / R3F and no client modules.
 * 3. A module that touches the DB, email or storage drivers imports `'server-only'`, unless a CLI
 *    script needs it (`server-only` throws outside the react-server condition).
 * Type-only imports are ignored: they're erased at build time.
 */
const ROOT = resolve(__dirname, '..', '..');
const SRC = join(ROOT, 'src');
const rel = (file: string) => relative(ROOT, file).split('\\').join('/');

interface ModuleInfo {
  directive: 'use client' | 'use server' | null;
  serverOnly: boolean;
  local: string[]; // resolved local files (runtime imports, static and dynamic)
  packages: string[];
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(path);
    return /\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [path] : [];
  });
}

function resolveLocal(from: string, spec: string): string | null {
  const base = spec.startsWith('@/')
    ? join(SRC, spec.slice(2))
    : spec.startsWith('.')
      ? resolve(dirname(from), spec)
      : null;
  if (!base) return null;
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

const cache = new Map<string, ModuleInfo>();
function info(file: string): ModuleInfo {
  const cached = cache.get(file);
  if (cached) return cached;
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const specs: string[] = [];
  let directive: ModuleInfo['directive'] = null;
  const first = source.statements[0];
  if (first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression)) {
    const text = first.expression.text;
    if (text === 'use client' || text === 'use server') directive = text;
  }
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const clause = statement.importClause;
      const typeOnly =
        clause !== undefined &&
        (clause.phaseModifier === ts.SyntaxKind.TypeKeyword ||
          (!clause.name &&
            clause.namedBindings !== undefined &&
            ts.isNamedImports(clause.namedBindings) &&
            clause.namedBindings.elements.length > 0 &&
            clause.namedBindings.elements.every((e) => e.isTypeOnly)));
      if (!typeOnly) specs.push(statement.moduleSpecifier.text);
    } else if (
      ts.isExportDeclaration(statement) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      !statement.isTypeOnly &&
      !(
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause) &&
        statement.exportClause.elements.every((e) => e.isTypeOnly)
      )
    ) {
      specs.push(statement.moduleSpecifier.text);
    }
  }
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      specs.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  const result: ModuleInfo = {
    directive,
    serverOnly: specs.includes('server-only'),
    local: [],
    packages: [],
  };
  for (const spec of specs) {
    const resolved = resolveLocal(file, spec);
    if (resolved) result.local.push(resolved);
    else if (!spec.startsWith('.') && !spec.startsWith('@/')) result.packages.push(spec);
  }
  cache.set(file, result);
  return result;
}

/** Everything reachable from `start` (excluded), not walking into files `stop` accepts. */
function reachable(start: string, stop: (file: string) => boolean = () => false): Set<string> {
  const seen = new Set<string>();
  const queue = [...info(start).local];
  while (queue.length) {
    const file = queue.pop();
    if (file === undefined || seen.has(file)) continue;
    seen.add(file);
    if (!stop(file)) queue.push(...info(file).local);
  }
  return seen;
}

const SERVER_MODULES = new Set(
  ['src/env.ts', 'src/db/index.ts', 'src/lib/auth.ts', 'src/lib/email/index.ts'].map((f) =>
    join(ROOT, f),
  ),
);
const STORAGE_DRIVERS = ['index.ts', 'r2.ts', 'local.ts', 'images.ts'].map((f) =>
  join(SRC, 'lib', 'storage', f),
);
const isServerCode = (file: string) =>
  SERVER_MODULES.has(file) || STORAGE_DRIVERS.includes(file) || info(file).serverOnly;
const isAction = (file: string) => info(file).directive === 'use server';

const srcFiles = walk(SRC);

describe('server/client boundaries', () => {
  it('no client component reaches server-only code', () => {
    const offenders = srcFiles
      .filter((file) => info(file).directive === 'use client')
      .flatMap((file) =>
        [...reachable(file, isAction)]
          .filter((dep) => !isAction(dep) && isServerCode(dep))
          .map((dep) => `${rel(file)} → ${rel(dep)}`),
      );
    expect(offenders).toEqual([]);
  });

  it("feature index.ts entries don't pull in three.js or client modules", () => {
    const entries = srcFiles.filter((file) =>
      /src[\\/]features[\\/][^\\/]+([\\/][^\\/]+)?[\\/]index\.ts$/.test(file),
    );
    expect(entries.length).toBeGreaterThan(0);
    const offenders = entries.flatMap((entry) => {
      const deps = [entry, ...reachable(entry)];
      return [
        ...deps
          .filter((dep) => info(dep).directive === 'use client')
          .map((dep) => `${rel(entry)} → client module ${rel(dep)}`),
        ...deps.flatMap((dep) =>
          info(dep)
            .packages.filter(
              (p) => p === 'three' || p.startsWith('three/') || p.startsWith('@react-three/'),
            )
            .map((p) => `${rel(entry)} → ${rel(dep)} imports ${p}`),
        ),
      ];
    });
    expect(offenders).toEqual([]);
  });

  it("modules that touch the DB, email or storage import 'server-only' (unless a CLI script needs them)", () => {
    // `server-only` throws outside React's server build: CLI scripts and the proxy can't use it.
    const usedByScripts = new Set([
      ...walk(join(ROOT, 'scripts')).flatMap((script) => [...reachable(script)]),
      ...reachable(join(SRC, 'proxy.ts')),
    ]);
    const offenders = srcFiles.filter((file) => {
      // pages, layouts, routes and instrumentation: server by nature
      if (file.startsWith(join(SRC, 'app')) || file === join(SRC, 'instrumentation.ts'))
        return false;
      if (
        SERVER_MODULES.has(file) ||
        STORAGE_DRIVERS.includes(file) ||
        file.startsWith(join(SRC, 'db'))
      )
        return false; // the server modules themselves (shared with CLI scripts)
      const m = info(file);
      if (m.serverOnly || m.directive === 'use server' || usedByScripts.has(file)) return false;
      return m.local.some((dep) => SERVER_MODULES.has(dep) || STORAGE_DRIVERS.includes(dep));
    });
    expect(offenders.map(rel)).toEqual([]);
  });
});
