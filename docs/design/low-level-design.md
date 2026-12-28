# Low-level design

Status: initial design outline; interfaces, schemas, and policies are not implemented or finalized.

## Proposed responsibilities

| Component | Input | Responsibility | Output |
| --- | --- | --- | --- |
| Controller | Validated transport request and identity context | Delegate to application service; translate results | Response or structured error |
| Orchestrator | Execution request and policy | Coordinate steps and lifecycle within configured limits | Execution outcome |
| Agent | Task, permitted tools, and context | Apply agent-specific behavior via provider-independent interfaces | Agent result or explicit failure |
| Provider adapter | Normalized model request | Translate to and from vendor API | Normalized response, usage, or error |
| Tool executor | Authorized tool request | Validate, apply policy, execute, and report outcome | Tool result or explicit failure |
| Persistence adapter | Domain data and query | Persist and retrieve through module-owned contracts | Data or explicit failure |

## Contracts to specify before coding

- Agent registration, discovery, configuration validation, and versioning.
- Provider request/response capabilities, model selection, streaming support, error classification, and usage reporting.
- Tool schemas, permissions, side effects, result limits, timeouts, and audit records.
- Execution states, step transitions, cancellation, context limits, and history.
- Pagination, error envelope, authorization context, and API versioning.
- Queue delivery semantics, idempotency, job retry, duplicate handling, and transaction boundaries.

## Failure handling

Timeouts and retries must be bounded and observable; do not retry non-retryable failures or unsafe side effects without an explicit idempotency strategy. Provider fallback must respect authorization, data residency, model capability, and cost policies. Exact classifications, limits, and fallback eligibility are TBD.

See [AI architecture](../ai/ai-architecture.md) and [ADR template](../adr/template.md).
