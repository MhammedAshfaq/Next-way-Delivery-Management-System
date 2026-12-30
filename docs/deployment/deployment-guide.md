# Deployment guide

Status: local foundation plus Phase 2 identity controls. See the [README](../../README.md) for migration and bootstrap commands. Production deployment configuration and operational controls do not yet exist.

## Before implementation

Decide deployment environment, DNS/TLS termination, secret management, network exposure, deployment approvals, backup location, recovery objectives, monitoring, and rollback policy. Define separate development and production configuration.

## Intended deployment sequence

1. Build and verify versioned images and configuration; provision protected `DATABASE_URL` and `JWT_ACCESS_SECRET` secrets and persistent storage. Configure SMTP and `PASSWORD_RESET_URL` before enabling password-reset requests.
2. Verify PostgreSQL and Redis readiness, and back up data according to the approved plan.
3. Run reviewed Prisma migrations as a controlled step; stop deployment on failure.
4. Start the API, worker, and frontend with health checks and appropriately restricted networking.
5. Verify readiness, application behavior, queue processing, logs, and provider connectivity without exposing secrets.

## Frontend hosting requirements

`npm run build` in `apps/frontend` produces static files in `dist`. Whatever hosts them must:

- Serve `index.html` for any path that is not a file, so links such as `/reset-password` open.
- Forward `/api` to the backend on the same origin, and set `TRUST_PROXY_HOPS` to match.
- Use HTTPS and send a Content Security Policy that limits scripts to the app's own origin.
- Cache `/assets` for a long time, but not `index.html`, so users receive new releases.
- Leave query strings out of access logs for `/reset-password`, because the link carries a token.

Set `WEB_APP_ORIGIN` to the public `https://<host>` address; the API does not start in production without it. Choose the domain before users add passkeys, because changing it makes them all unusable.

Set `PASSWORD_RESET_URL` to the public `https://<host>/reset-password` address.

## Recovery

Migration reversibility, compatible rollout, recovery from partial deployment, and database restoration must be explicitly tested; rolling back an image does not automatically roll back data. Add exact commands, variables, and operational runbooks only once implemented and validated. See [Docker architecture](../devops/docker-architecture.md).
