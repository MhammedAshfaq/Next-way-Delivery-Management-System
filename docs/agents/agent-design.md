# Agent design

Status: proposed; no agent registry, agent, or orchestration engine exists.

## Lifecycle and responsibilities

1. Register and discover an agent definition and validate its configuration.
2. Authorize an execution, select the agent and permitted tools, and establish context and execution limits.
3. Coordinate model calls, tools, and, where permitted, other agents.
4. Record execution steps, failures, usage, and outcomes according to retention and privacy policy.

The orchestrator owns execution flow; agent behavior is independent of provider adapters. Tool execution is mediated by a registry and executor, not by direct unvalidated model instructions. Agent-to-agent interaction uses orchestrated, explicit contracts; permissions, delegation depth, recursion and cycle limits are TBD.

## Lifecycle sketch

```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> Running: authorized and started
  Running --> Completed: successful
  Running --> Failed: unrecoverable error
  Requested --> Cancelled: cancellation accepted
  Running --> Cancelled: cancellation accepted
  Completed --> [*]
  Failed --> [*]
  Cancelled --> [*]
```

This is an illustrative state sketch, not an approved state machine. Queued, waiting, retrying, partial-result, timeout, and cancellation semantics require design.

## Design inputs still needed

Agent ownership and versioning, dynamic versus static registration, configuration schema, execution budgets, tool trust and sandboxing, memory scope, human approval, and observability visibility are TBD. Test behavior and failure paths rather than assuming an LLM response is deterministic.
