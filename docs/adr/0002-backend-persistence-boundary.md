# ADR-0002: Central backend persistence boundary

- Status: Accepted
- Date: 2026-12-26
- Decision owners: NEXTWAY project stakeholders
- Related requirements and ADRs: [Modular monolith](../architecture/modular-monolith.md), [database design](../database/database-design.md), [ADR-0001](./0001-foundation-workspace.md)

## Context and problem

Feature application services previously used Prisma Client directly. This coupled business services, guards, and audit handling to persistence details and made the requested controller → service → repository flow unclear.

## Decision drivers

- Keep a modular monolith with explicit dependency injection.
- Centralize database runtime configuration and Prisma access.
- Keep application behavior in feature services and persistence operations in repositories.
- Preserve Prisma's migration and generation workflow.

## Options considered

| Option | Benefits | Trade-offs / risks |
| --- | --- | --- |
| Central `src/db` with domain repositories | One visible persistence boundary and consistent Prisma infrastructure | Requires narrow repository interfaces to avoid a central module becoming a domain service |
| Repositories owned locally by each feature | Strong feature ownership and fewer central files | Does not match the requested central database layout |
| Feature services call Prisma Client directly | Minimal code | Couples application behavior to ORM queries and weakens testing boundaries |

## Decision

Use `apps/backend/src/db` for Prisma runtime infrastructure and persistence-only repositories grouped by concern (`auth`, `users`, `rbac`, `audit`). Feature controllers call application services; those services call repositories. Repositories contain database queries and persistence transactions, not duplicate business-service layers. Keep `schema.prisma`, migrations, and seed data under `apps/backend/prisma`, outside compiled source.

## Consequences

- Positive: Prisma usage is isolated behind injectable repository classes; services can be tested without Prisma Client; persistence transactions remain explicit.
- Negative and operational implications: Central persistence code can become a coupling point; keep repository APIs domain-focused and avoid exposing generic Prisma delegates to feature services.
- Security, data, migration, and testing implications: Security-sensitive multi-row changes and their audit records remain transactional in repositories. Schema changes require reviewed, checked-in Prisma migrations; use `migrate dev` only in development and `migrate deploy` for controlled deployments.

## Approval and follow-up

The project owner selected the central repository layout on 2026-12-26. Revisit this decision if future domains require stronger independent ownership or separate data stores.
