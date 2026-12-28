# ADR-0001: Foundation workspace

- Status: Superseded by [ADR-0003](./0003-independent-app-packages.md)
- Date: 2026-12-23
- Decision owners: Project stakeholders
- Related requirements and ADRs: [Project overview](../overview/project-overview.md), [roadmap](../roadmap.md)

## Context and problem

The approved Phase 1 foundation needs a runnable workspace without deciding unresolved business workflows, identity, data ownership, provider policies, or production deployment.

## Decision drivers

- Preserve the modular-monolith direction and requested TypeScript stack.
- Allow the frontend and API to run locally without requiring external providers.
- Keep the initial setup small and testable.

## Options considered

| Option | Benefits | Trade-offs / risks |
| --- | --- | --- |
| npm workspaces with frontend and backend under `apps/` | One lockfile and straightforward local development | Requires coordination of dependency versions |
| Separate repositories | Independent release cycles | Adds operational overhead and weakens the single-workspace foundation |

## Decision

Propose npm workspaces with `apps/backend` and `apps/frontend`; the user selected this workspace layout for the Phase 1 implementation. NestJS listens on port 3003 and the Vite development server uses its default port 5173. Development Compose provides PostgreSQL and Redis. The API and frontend are run locally.

## Consequences

- Positive: A single workspace provides a basic API and frontend, tests, and local infrastructure.
- Negative and operational implications: The development setup is not a production deployment. Redis is ephemeral, and the database volume is not a backup.
- Security, data, migration, and testing implications: This ADR covered only the initial foundation. Identity and RBAC have since been implemented under the approved Phase 2 scope; their data model and persistence boundary are documented in the database design and [ADR-0002](./0002-backend-persistence-boundary.md). Production deployment and other domain workflows remain outside this ADR.

## Approval and follow-up

The initial workspace was approved for Phase 1 on 2026-12-23. The package-management choice was later superseded by the project owner's approval of independent backend and frontend npm projects on 2026-12-27. Other Phase 1 decisions remain subject to their applicable ADRs and requirements.
