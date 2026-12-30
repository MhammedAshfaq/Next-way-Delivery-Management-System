# Modular monolith architecture

Status: proposed. The requested modular-monolith constraint and technology choices are inputs; module boundaries and interaction details below require review.

## Principles

- One application codebase and domain, with explicit module-owned interfaces and dependency injection.
- Domain behavior does not depend on AI vendor SDKs. Adapters implement provider-facing ports; selection is configuration-driven.
- Keep controllers, transport, persistence, vendor SDKs, and orchestration concerns separate. Use repositories where useful, not by default for every table.
- Prefer in-process module communication; asynchronous work may be delegated to BullMQ. A worker is another runtime entry point for the same application, not an independently owned microservice.
- Modules do not reach into other modules' persistence internals. Shared transactions and asynchronous boundaries require explicit design.

## Proposed module boundaries

| Module | Responsibility |
| --- | --- |
| Identity and access | Password authentication, role/permission authorization, sessions, and security audit; MFA is deferred |
| Agents | Agent definitions, configuration, registration, and discovery |
| Orchestration | Execution lifecycle, coordination, and agent-to-agent interactions |
| Providers | Provider adapters, model selection, and policy-driven fallback |
| Tools | Tool registration, authorization, and controlled execution |
| Conversations and memory | Conversation context and memory lifecycle |
| Knowledge | Ingestion and retrieval for RAG |
| Execution and observability | Execution history, usage, cost, logging, and tracing |

Boundaries may be merged or refined as requirements emerge. User identity and RBAC are global in the approved Phase 2 scope; organization/agency-scoped authorization, ownership of shared data, transaction boundaries, and event contracts remain TBD.

```mermaid
flowchart LR
  UI[React frontend] --> API[NestJS API]
  API --> Agents[Agents]
  API --> Orchestration[Orchestration]
  Orchestration --> Agents
  Orchestration --> Providers[Provider port and adapters]
  Orchestration --> Tools[Tools]
  Orchestration --> Memory[Conversations and memory]
  Orchestration --> Knowledge[Knowledge retrieval]
  Orchestration --> Runs[Execution and observability]
  API --> Queue[BullMQ and Redis]
  Queue --> Worker[Worker entry point]
  Worker --> Orchestration
  API --> DB[(PostgreSQL)]
  Worker --> DB
  Providers --> Vendors[External providers or Ollama]
```

This logical view is not a dependency prescription or implemented topology. See [HLD](../design/high-level-design.md) and [Docker architecture](../devops/docker-architecture.md).

The frontend's structure is described in [frontend architecture](frontend-architecture.md).

## Backend source layout

The project owner requested this layout on 2026-12-28. All paths are under `apps/backend/src`.

| Folder | Contents |
| --- | --- |
| `modules/<feature>` | Module, controller, service, constants, `dto/request/`, `dto/response/`, and any guards or decorators the feature owns |
| `transformers/<feature>` | One function per API, such as `loginTransformer`, that maps the result to its response DTO |
| `types/<feature>` | TypeScript types shared between files |
| `db/<feature>` | Repositories; the only code that uses Prisma |
| `mailer` | Email delivery; infrastructure with no API of its own |
| `common` | Response format, logging, and decorators that belong to no feature |
| `config` | Environment validation |

Modules are split by who uses the API. `modules/admin` holds everything super-admins and sub-admins do, with one folder per area (`users`, which includes admins, and `roles`) and URLs under `/api/admin`. `modules/rbac` has no API; it only decides what a user may do. Delivery users' own actions will get a separate module. `db/<feature>` is named after the tables, so several modules can share a repository.

Controllers pass the validated DTO and the request context (user, IP address, user agent) to the service and return its result. Services apply business rules, call repositories, and return response DTOs.

## Backend persistence boundary

The approved identity/RBAC implementation uses `apps/backend/src/db` for Prisma runtime infrastructure and persistence repositories. Feature controllers call their feature application services, which own validation and business policy and delegate persistence to repositories under `db/auth`, `db/users`, `db/rbac`, and `db/audit`. Repositories own Prisma queries and persistence transactions; business rules should not be duplicated in controllers or repository adapters. No extra database-service layer sits between an application service and a repository.

`schema.prisma`, migrations, and the seed remain in `apps/backend/prisma`, outside compiled `src`, so Prisma CLI generation and deployment use the conventional artifact location. Development creates migrations with `prisma migrate dev`; controlled deployments apply committed migrations with `prisma migrate deploy`.
