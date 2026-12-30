# NEXTWAY

Modular-monolith foundation with the approved Phase 2 identity and RBAC baseline, and the web pages for signing in and managing passwords. Delivery workflows, AI providers, queues, and production deployment are not implemented.

## Backend local development

The backend is a NestJS modular monolith using Prisma and PostgreSQL. Use Node.js 22.22 or newer, npm, and Docker Desktop with Docker Compose v2. The API runs on your host with Node.js; this Compose project supplies isolated PostgreSQL, pgAdmin, and Redis services. You do not need a host-installed PostgreSQL server.

Install and configure the backend from its own directory:

```sh
cd apps/backend
npm ci
cp .env.example .env
```

Edit `.env` before starting services:

- Set `POSTGRES_PASSWORD` to a strong random value and use the same value in `DATABASE_URL`. A hex value from `openssl rand -hex 24` is URL-safe.
- Set a unique `PGADMIN_DEFAULT_EMAIL` and a strong `PGADMIN_DEFAULT_PASSWORD`.
- Generate `JWT_ACCESS_SECRET` with `openssl rand -base64 48`.
- Keep these values only in the ignored `.env` file. To provision the first administrator, also set the `BOOTSTRAP_ADMIN_*` values there.

Start this project's backend infrastructure:

```sh
docker compose --env-file .env up -d postgres pgadmin redis
docker compose --env-file .env ps
```

The backend Compose file is kept under `apps/backend`. The Compose project is named `nextway`; its containers and named data volumes are separate from other Docker projects. Compose generates names such as `nextway-redis-1` without a fixed container name. PostgreSQL is published only on `127.0.0.1:5435`, pgAdmin on `127.0.0.1:5051`, and Redis on `127.0.0.1:6381` to avoid the host Redis and other projects. Open pgAdmin at http://127.0.0.1:5051. To register the database, use host `postgres`, port `5432`, database `nextway`, and username `nextway`—pgAdmin reaches PostgreSQL over the private Compose network. Redis is available at `redis://127.0.0.1:6381`, but the backend does not use it yet.

Generate the Prisma Client when setting up dependencies or after changing the Prisma schema:

```sh
npm run prisma:generate
```

Apply the checked-in schema migration, then bootstrap identity data and the initial super-admin. Super-admin credentials are seeded from the `BOOTSTRAP_ADMIN_*` values in `.env`; they do not belong in a schema migration.

```sh
npm run prisma:migrate:deploy
npm run bootstrap:super-admin
```

The bootstrap requires a unique admin username, email, mobile number, profile fields, and a 12–128 character password. It is safe to rerun: it will not replace an existing active super-admin. Login issues tokens after a valid username and password or a passkey; MFA is deferred to a later development sprint. SMTP settings are required for password reset emails.

For schema changes, update `apps/backend/prisma/schema.prisma` and create a reviewed migration against a development database:

```sh
npm run prisma:migrate:dev -- --name describe_change
```

Commit both the schema and generated migration. Deployments apply checked-in migrations with `prisma:migrate:deploy`; do not modify production schema manually or use `migrate dev` against production.

Backend persistence is grouped under `apps/backend/src/db`: Prisma runtime infrastructure and auth, user, RBAC, and audit repositories. Feature controllers call application services, which call repositories. The Prisma schema, migrations, and seed remain under `apps/backend/prisma` for Prisma CLI and deployment tooling.

Run the API in a separate terminal:

```sh
npm run dev
```

The API listens at http://localhost:3003, with process health at `/api/health` and Swagger at `/api/docs`. NestJS's default ConsoleLogger provides readable terminal output with colors when supported; a global interceptor logs each API request's method, route template, status, and duration. Request bodies, query strings, and headers are not logged. Run the frontend separately only when needed, in another terminal opened at the repository root:

```sh
cd apps/frontend
npm ci
npm run dev
```

Open the frontend at http://localhost:5173 and sign in with the super-admin account created by the bootstrap. For password reset emails, set `PASSWORD_RESET_URL` to `http://localhost:5173/reset-password` along with the SMTP settings. See the [frontend architecture](docs/architecture/frontend-architecture.md) for how the app is organized. Vite proxies `/api` to the backend; if port 5173 is occupied, Vite may choose another port.

To run the built backend instead of watch mode, run `npm run build` and then `npm run start` from `apps/backend`.

Stop this project's containers without removing their data:

```sh
docker compose --env-file .env stop postgres pgadmin redis
```

Do not use `docker compose down -v` unless you intend to permanently delete this project's PostgreSQL and pgAdmin data volumes. Redis is included as backend infrastructure but is not connected to the application yet. The frontend remains host-run and has no Docker Compose service or Dockerfile yet. These settings are for local development only.

## Checks

```sh
cd apps/backend
npm run build
npm test
cd ../frontend
npm run build
npx playwright install chromium
npm run test:e2e
```

The end-to-end tests start both applications or reuse development servers already running on ports 3003 and 5173. Ensure any existing servers on those ports belong to this project. Each app has its own `package.json`, `package-lock.json`, `node_modules`, and npm scripts; run npm commands from the corresponding app directory. See the [documentation index](docs/README.md), [roadmap](docs/roadmap.md), and [independent package ADR](docs/adr/0003-independent-app-packages.md).
