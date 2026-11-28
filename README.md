# Car Configurator Platform

White-label, multi-tenant 3D configurator for tint/PPF shops. Plan and decisions: [docs/PLAN.md](docs/PLAN.md).
`legacy/` is the old app, kept as read-only reference.

## Local setup

Requires Node 24, Docker, and pnpm (`corepack enable pnpm`).

```sh
pnpm install
cp .env.example .env.local        # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm db:up                        # Postgres in Docker on :54329
pnpm db:migrate
pnpm db:seed                      # demo tenant → http://demo.localhost:3000
pnpm admin:create --email you@example.com
pnpm dev
```

- Platform / dashboard / admin: http://localhost:3000
- Tenant sites: http://{slug}.localhost:3000
- Without `RESEND_API_KEY`, emails (invites) are written to `.mail/` instead of being sent (dev only).

## Scripts

| Command                 | What it does                                                   |
| ----------------------- | -------------------------------------------------------------- |
| `pnpm typecheck`        | `tsc --noEmit`                                                 |
| `pnpm lint`             | ESLint                                                         |
| `pnpm format`           | Prettier                                                       |
| `pnpm test`             | Unit tests (Vitest)                                            |
| `pnpm test:integration` | DB-backed tests (needs `db:up` + `db:migrate`)                 |
| `pnpm test:e2e`         | Playwright (Chromium) against `next dev` on port 4317          |
| `pnpm db:generate`      | New Drizzle migration from schema changes                      |
| `pnpm auth:generate`    | Regenerate `src/db/schema/auth.ts` from the Better Auth config |
| `pnpm admin:create`     | Create or promote a super admin (the only way to set the role) |
