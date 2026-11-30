# Agent instructions

Project rules live in [CLAUDE.md](CLAUDE.md), the plan in [docs/PLAN.md](docs/PLAN.md) and the engineering bar in
[docs/ENGINEERING.md](docs/ENGINEERING.md). Read all three first.
They apply to every agent, not only Claude. The block below is managed by `next dev`; edit only outside it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
