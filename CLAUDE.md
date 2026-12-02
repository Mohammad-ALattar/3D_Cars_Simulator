# Project instructions

These rules apply to every agent working here. [AGENTS.md](AGENTS.md) points back to this file and adds
the Next.js block managed by `next dev`; the two are meant to be read together.

- The source of truth for this project is [docs/PLAN.md](docs/PLAN.md). Read it before you make changes.
  Treat §2 "Decisions" as fixed. Ask about anything unclear or not specified instead of assuming.
- [docs/ENGINEERING.md](docs/ENGINEERING.md) is the binding engineering bar (structure, TypeScript, validation and
  security, performance and bundle budgets, i18n/RTL, SEO, accessibility, testing). Read it before you change code and
  follow it. A change to a rule goes into that file in the same PR, with the reason.
- For Next.js APIs and conventions, follow the version-matched docs in `node_modules/next/dist/docs/`
  (see AGENTS.md) over memory. If they conflict with PLAN.md on _what_ to build, PLAN.md wins and the
  conflict is raised (e.g. PLAN's `middleware.ts` became `proxy.ts` in Next 16).
- `legacy/` holds the old Vite + React 18 app and is **read-only reference**: behaviour, mesh names, assets.
  - Do not edit, build, lint, typecheck, or test it, and do not import from it.
  - It is excluded from tsconfig, ESLint, Prettier, Vitest, and Tailwind source scanning. Keep it that way.
  - Do not port the bugs listed in PLAN §10.
- Package manager: pnpm (version pinned via `packageManager` in package.json).
- `@better-auth/core` is internal API: import it only in `src/lib/invitations/credential-user.ts`
  (enforced by ESLint). Keep `better-auth`, `@better-auth/core` and `auth` on the exact same version and
  run `pnpm test:integration` on every bump.
