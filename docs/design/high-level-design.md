# High-level design

Status: proposed; workflow, deployment, and security choices remain subject to approval.

## Context and execution

The frontend communicates with a NestJS API. The API validates requests and authorizes operations; orchestration coordinates agents, tools, context, and provider adapters. Long-running work may run through BullMQ in a worker from the same application codebase. PostgreSQL is the planned durable store and Redis supports the queue and, where justified, caching.

```mermaid
sequenceDiagram
  actor User
  participant UI as Frontend
  participant API as Backend API
  participant O as Orchestrator
  participant A as Agent
  participant P as Provider adapter
  participant M as Model provider
  User->>UI: Submit task
  UI->>API: Send request
  API->>O: Validate, authorize, initiate execution
  O->>A: Prepare agent context
  A->>P: Request model operation
  P->>M: Provider-specific request
  M-->>P: Response or error
  P-->>O: Normalized result or error
  O-->>API: Execution outcome
  API-->>UI: Response
```

The synchronous example does not decide whether requests run synchronously, asynchronously, or as streams. Queueing, progress, cancellation, and result delivery are TBD.

## Cross-cutting concerns

Validation, consistent response and error formats, correlation, structured logging, configuration validation, authorization, timeouts, retry limits, and observability should be applied consistently. Formats, trust boundaries, operating targets, and failure policies are TBD. Data flow and controls must be reviewed before handling real user data.

## Design dependencies

See [LLD](low-level-design.md), [agent design](../agents/agent-design.md), [security](../security/security-architecture.md), and [database](../database/database-design.md).
