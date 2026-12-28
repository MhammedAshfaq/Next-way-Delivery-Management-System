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

Migration reversibility, compatible rollout, recovery from partial deployment, and database restoration must be explicitly tested; rolling back an image does not automatically roll back data. Add exact commands, variables, and operational runbooks only once implemented and validated. See [Docker architecture](../devops/docker-architecture.md).
