# NEXTWAY product requirements document

Status: draft for discussion. The business workflow comes from the [BRD](business-requirements.md); proposed product capabilities, scope, priority, acceptance criteria, and approval remain TBD. No product features are implemented.

## Product intent

Explore a delivery-management system for NEXTWAY's UAE operation, supporting the discussed consignment lifecycle and client/agent financial processes. How the previously requested multi-AI-agent platform contributes to this business is TBD; no AI-driven delivery decisions are assumed.

## Participants

NEXTWAY staff enter consignment details; NEXTWAY teams collect consignments and operate the office or hub; NEXTWAY delivery staff deliver and mark completion. Clients/agents supply consignments and receive COD settlements. Recipients receive consignments and may pay COD. Specific user accounts, access, team boundaries, and client or recipient interfaces are TBD.

## Draft product capability register

These are proposed system capabilities derived from the discussion, not approved screens, workflows, or release commitments.

| ID | Desired capability | Linked business requirements | Priority / acceptance |
| --- | --- | --- | --- |
| PR-01 | Support staff entry of consignment details, including selection of a payment method. | BR-02, BR-05 | TBD |
| PR-02 | Support the consignment journey through NEXTWAY collection, office/hub handling, and delivery. | BR-02, BR-03 | TBD |
| PR-03 | Support recording successful delivery completion and the return of unsuccessful deliveries. | BR-04, BR-08 | TBD |
| PR-04 | Support COD collection and per-delivery settlement after the delivery charge is deducted. | BR-05, BR-06 | TBD |
| PR-05 | Support separate invoicing of non-COD delivery charges and charges for returned unsuccessful deliveries. | BR-07, BR-08 | TBD |

## Decisions before product approval

- Define mandatory data, supported payment methods, permissions, and the specific users and devices for each workflow.
- Decide whether and how clients and recipients access tracking or notifications.
- Define settlement, invoicing, return fees, operational exceptions, and evidence requirements.
- Set release scope, sequencing, success metrics, accessibility needs, and measurable acceptance criteria.
- Determine whether AI features are needed for particular delivery-management outcomes.

See the [functional requirements](functional-requirements.md) and [roadmap](../roadmap.md).
