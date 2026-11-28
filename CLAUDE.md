# Project instructions

- The source of truth for this project is [docs/PLAN.md](docs/PLAN.md). Read it before you make changes.
  Treat §2 "Decisions" as fixed. Ask about anything unclear or not specified instead of assuming.
- `legacy/` holds the old Vite + React 18 app and is **read-only reference**: behaviour, mesh names, assets.
  - Do not edit, build, lint, typecheck, or test it, and do not import from it.
  - It is excluded from tsconfig, ESLint, Prettier, Vitest, and Tailwind source scanning. Keep it that way.
  - Do not port the bugs listed in PLAN §10.
- Package manager: pnpm (version pinned via `packageManager` in package.json).
