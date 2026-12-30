# NEXTWAY

Delivery management platform: a modular monolith with a NestJS 11 / Prisma 6 / PostgreSQL backend and a React 19 / Vite / Tailwind 4 frontend.

Shared engineering standards, also used by Copilot:

@.github/copilot-instructions.md

The initial documentation was approved on 2026-12-23. New product, security, and architecture decisions still need the user's approval.

## Layout

- `apps/backend` and `apps/frontend` are independent npm projects. There is no root `package.json`; run npm commands inside the relevant app.
- `docs/` holds requirements, architecture, security, and API documentation. Start at `docs/README.md`.
- `dist/` is build output. Never edit it.

## Commands

| Task | Directory | Command |
| --- | --- | --- |
| Backend dev server (port 3003) | `apps/backend` | `npm run dev` |
| Backend build and unit tests | `apps/backend` | `npm run build`, `npm test` |
| One backend test file | `apps/backend` | `npm test -- src/modules/auth/auth.service.spec.ts` |
| Start PostgreSQL, pgAdmin, Redis | `apps/backend` | `docker compose --env-file .env up -d` |
| Frontend dev server (port 5173) | `apps/frontend` | `npm run dev` |
| Frontend build and end-to-end tests | `apps/frontend` | `npm run build`, `npm run test:e2e` |

## Working rules

- Change project files with the Edit and Write tools, not shell commands. The user reviews edits as diffs and undoes them with Rewind, and this folder has no Git history to fall back on.
- Never read or print `.env` values. Document new variables in `.env.example` and validate them in `apps/backend/src/config/environment.ts`.
- Never run `docker compose down -v`, `prisma migrate reset`, or anything else that deletes the local database.
- The user often has the dev servers running. Do not stop processes you did not start.
- Unit tests mock Prisma, so they cannot catch SQL or Prisma runtime errors. Check new or changed queries against a disposable PostgreSQL database, not the `nextway` one.
- Explain results in plain language, and say what was not tested.
