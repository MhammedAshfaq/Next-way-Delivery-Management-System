# NEXTWAY business requirements document

Status: draft for review; based on the business discussion of 15 December 2026. No requirements are approved or implemented. Owner, sponsor, approvers, and approval date: TBD.

## Business context

NEXTWAY operates as an intermediary in the delivery cycle in the UAE. NEXTWAY collects consignments from clients or agents, brings them to a NEXTWAY office or sorting hub, and uses its own delivery staff to deliver them to recipients. For this discussion, **client** and **agent** mean the same business role; they are not AI agents.

The proposed system is intended to support this operation. Detailed business goals, volumes, commercial objectives, geographic coverage within the UAE, and measurable success criteria are TBD.

## Stakeholders and terminology

| Term | Meaning in this document |
| --- | --- |
| Client / agent | The party from whom NEXTWAY collects consignments and to whom COD proceeds are settled. The system calls them **merchant** everywhere. |
| NEXTWAY staff | Staff who enter consignment details. Specific job roles and permissions are TBD. |
| Collection staff | NEXTWAY team members who collect consignments; their relationship to delivery staff is TBD. |
| Delivery staff | NEXTWAY's own staff who deliver consignments and mark successful deliveries complete. |
| Recipient | The intended receiver of a consignment; may pay a COD amount. |
| COD | Cash on delivery: an amount collected from the recipient for settlement to the client/agent. Supported payment methods are TBD. |

## Discussed business workflow

```mermaid
flowchart TD
  A[NEXTWAY staff enter consignment details] --> B[NEXTWAY collects from client / agent]
  B --> C[NEXTWAY office / sorting hub]
  C --> D[NEXTWAY delivery staff attempt delivery]
  D -->|Successful| E[Delivery staff mark delivery complete]
  D -->|Unsuccessful| F[Return consignment to client / agent]
  E --> G{COD applies?}
  G -->|Yes| H[Collect COD and deduct delivery charge]
  H --> I[Settle remainder with client / agent after delivery]
  G -->|No| J[Invoice client / agent separately for delivery]
  F --> K[Client / agent pays a return-related charge]
```

The diagram summarizes the discussion, not an approved process or a prescribed transaction sequence. Payment timing, recording, and exceptions require further definition.

## Draft business requirements

| ID | Discussed business need | Status |
| --- | --- | --- |
| BR-01 | Support consignment delivery operations in the UAE, with NEXTWAY acting between clients/agents and recipients. | Draft |
| BR-02 | NEXTWAY staff enter consignment details, and NEXTWAY collects consignments from clients/agents. | Draft |
| BR-03 | Collected consignments go to a NEXTWAY office or sorting hub before delivery by NEXTWAY's own delivery staff. | Draft |
| BR-04 | Delivery staff mark successful deliveries as completed; unsuccessful deliveries are returned to the client/agent. | Draft |
| BR-05 | Support COD: the recipient pays the consignment amount, which is due to the client/agent. The payment method is selected when the consignment is created; supported methods are TBD. | Draft |
| BR-06 | After each COD delivery, deduct NEXTWAY's delivery charge from the collected amount and settle the remainder with the client/agent. | Draft |
| BR-07 | Invoice the client/agent separately for delivery charges on non-COD consignments. | Draft |
| BR-08 | Charge the client/agent when an unsuccessful delivery is returned. The amount and calculation are TBD. | Draft |

Priority, rationale, success measures, owners, and acceptance criteria for each requirement are TBD. See the [product requirements](product-requirements.md) and [functional requirements](functional-requirements.md).

## Open business decisions

- Required consignment information, booking changes, cancellation, and responsibility for data accuracy.
- Coverage, offices and hubs, collection and delivery assignments, and handover confirmation.
- Supported payment methods, who selects them, payment verification, and COD collection and reconciliation procedures.
- Settlement mechanism, payment timing definition, deductions, rounding, taxes, and handling COD amounts smaller than charges.
- Non-COD invoicing schedule, payment terms, and treatment of overdue or disputed charges.
- Return charge calculation, return workflow, undeliverable reasons, retries or exceptions, and treatment of collected money when a delivery fails.
- Evidence beyond delivery staff marking a delivery complete, recipient communication, and customer access or tracking.
- Loss, damage, prohibited goods, privacy, retention, UAE legal and regulatory obligations, and contractual responsibilities.
- Business goals, expected volumes, service levels, launch scope, success measures, owners, and approvers.
- The role and priority of AI in NEXTWAY's delivery business; AI requirements remain separate from the business-agent role.
