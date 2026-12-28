# Functional requirements

Status: draft for discussion; no functionality is implemented. The following proposed requirements translate the [BRD](business-requirements.md) and [PRD](product-requirements.md) into candidate system behavior. Data fields, permissions, error handling, priority, and detailed acceptance criteria are TBD.

## NEXTWAY delivery-management requirements

| ID | Proposed behavior | Linked product requirement | Status |
| --- | --- | --- | --- |
| FR-01 | Enable NEXTWAY staff to enter a consignment and select its payment method at creation. Required fields and supported methods are TBD. | PR-01 | Draft |
| FR-02 | Support recording NEXTWAY's collection of a consignment from a client/agent and its handling at an office or sorting hub. Handover details and responsible roles are TBD. | PR-02 | Draft |
| FR-03 | Support recording delivery by NEXTWAY delivery staff and allow them to mark a successful delivery complete. Additional proof requirements are TBD. | PR-02, PR-03 | Draft |
| FR-04 | Support recording an unsuccessful delivery and its return to the client/agent, including the applicable return charge once the charging rules are defined. | PR-03, PR-05 | Draft |
| FR-05 | Support recording COD collected from the recipient and the amount due to the client/agent. Payment verification and exception handling are TBD. | PR-04 | Draft |
| FR-06 | Support settlement after each COD delivery, with the delivery charge deducted from the collected amount. Settlement method and insufficient-funds handling are TBD. | PR-04 | Draft |
| FR-07 | Support separate invoicing of delivery charges for non-COD consignments. Invoice timing and payment terms are TBD. | PR-05 | Draft |

These requirements do not decide whether recording, charging, settlement, or invoicing is automatic. Do not equate a recorded completion or calculated amount with a verified payment or actual settlement.

## Previously requested platform capabilities

Agent registration, discovery, configuration, execution, orchestration, agent-to-agent communication, tools, context, memory, provider selection, fallback, retry, timeouts, RAG, execution history, usage, cost, and observability remain requested platform capabilities. Their role in NEXTWAY's business, priority, and detailed acceptance criteria are TBD. A business client/agent is distinct from an AI agent.

## Refinement required

Before implementation, define authorized roles, inputs and outputs, lifecycle and failure states, payment and return exceptions, audit needs, data handling, and testable acceptance criteria for each approved requirement. No API endpoint, database schema, AI behavior, or UI is specified by this register.
