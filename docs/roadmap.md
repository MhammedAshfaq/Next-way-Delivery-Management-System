# Development roadmap

Status: the initial documentation and Phase 1 foundation were approved for implementation on 2026-12-23. Phase 2 identity and access scope below was approved on 2026-12-26; all other sequencing is proposed, not an approved delivery schedule.

The later phases predate the draft NEXTWAY delivery-management requirements and must be reviewed against business priorities. AI feature priority and its relationship to delivery operations are TBD.

| Phase | Intended outcomes | Gate / dependencies |
| --- | --- | --- |
| 0. Documentation and discovery | Establish documentation, identify unknowns, and review target architecture. | Initial documents and Phase 1 scope approved; outstanding decisions remain TBD. |
| 1. Foundation | Establish TypeScript workspace, NestJS and React foundations, CI, baseline tests, and development Compose infrastructure. | Foundation implemented; identity direction and production security/operational baseline remain unresolved. |
| 2. Data and API foundations | Implement the approved NEXTWAY user, RBAC, password authentication, refresh-session, and audit foundations described in [security architecture](security/security-architecture.md), [database design](database/database-design.md), and [API contracts](api/README.md). Passkey sign-in and the web pages for signing in and managing passwords were added on 2026-12-29; user and role administration pages are not built. | Identity is global (no tenant/agency-scoped authorization in this phase); MFA/authenticator support is deferred to a later sprint (possibly sprint 6 or 7; schedule TBD); audit retention and production secret delivery remain operational decisions. |
| 3. Provider and agent core | Add provider-neutral contracts, selected adapters, registration, execution, controlled tools, usage tracking, and policy-driven failure handling. | Approved provider, agent, tool, cost, and data-sharing policies; deterministic tests. |
| 4. Orchestration and background work | Add approved coordination, execution history, queues, retry, idempotency, and recovery. | Explicit transaction and delivery semantics, execution limits, operational tests. |
| 5. Memory and knowledge | Implement approved conversation/memory lifecycle and RAG ingestion and retrieval. | Agreed storage, access control, retention, evaluation, and deletion approach. |
| 6. Product experience and hardening | Deliver prioritized frontend journeys; complete end-to-end, security, performance, and recovery verification; prepare deployment. | Approved user journeys, measurable non-functional targets, and release criteria. |

Provider rollout order, release milestones, staffing, scheduling, production readiness, and exact feature scope are TBD. Documentation, tests, security, and observability evolve alongside every phase.
