# Database design

Status: the Prisma PostgreSQL schema and migrations implement the approved Phase 2 identity and access model. Other candidate data areas remain conceptual; the API connects lazily when database-backed operations are used.

## Identity and access model

The current identity model uses `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `user_permissions`, `refresh_tokens`, `passkeys`, `passkey_challenges`, and `audit_logs`. MFA-specific schema and configuration are deferred to a later development sprint. Role and permission identifiers are data, not TypeScript enums, so additional roles (for example `ACCOUNT_ADMIN` or `AGENCY_ADMIN`) can be seeded or managed without changing authentication. Authorization is global in this phase; agency/tenant scoping is not implemented.

Prisma runtime access is in `apps/backend/src/db`; feature repositories there own database queries and persistence transactions. Application services remain in their feature modules and call repositories rather than Prisma Client directly. The Prisma schema, migration history, and seed are kept in `apps/backend/prisma`; generate a migration from schema changes in development and apply only checked-in migrations during deployment.

`employee_code` is unique and database-generated from a PostgreSQL sequence starting at 1000 (`EMP-001000`, ...). The user list search finds text anywhere in the employee code, first and last name, username, or email. `users_search_idx`, a trigram index from the `pg_trgm` extension, serves it; the unique indexes only find exact values. Searches of one or two letters cannot use it and read the whole table. The mobile number is not searched, so it is not in this index.

Phone numbers are stored in two columns: the country code with its plus sign (`+971`), and the number without it or its leading 0 (`501234567`). In `users` the two together are unique. The migration that split them took numbers without a plus sign as UAE numbers.

## Merchants

`merchants` holds the businesses NEXTWAY collects consignments from. `merchant_code` is unique and database-generated from its own sequence (`MER-001000`, ...). `tax_number` has a neutral name because `country` decides what it is: a TRN in the UAE, a VAT or tax number elsewhere. `auto_adjust` is only saved for now. Merchants are soft-deleted with `deleted_at`, so consignments can still name them. `merchants_search_idx` serves the search in the merchant code and name. There is no orders count: it will be counted from the consignments once they exist.

User-role, role-permission, and user-permission pairs have unique constraints. User permission overrides are `GRANT` or `DENY`; a direct user `DENY` takes precedence over any role grant. The protected super-admin marker is data-driven and used to prevent non-super-admin delegation and removal of the last active super-admin.

`passkeys` holds each user's registered public keys, with a name, a use counter, and when each was last used. `passkey_challenges` holds single-use values that a device must sign; a row is deleted when used, and expired rows are deleted when the next one is created.

Refresh tokens have expiry, revocation, family, and replacement data for rotation and reuse detection; refresh/reset tokens are stored only as hashes. Audit metadata must never contain credentials. Audit retention and deletion are operational decisions and remain TBD.

## Intended data areas

PostgreSQL is the planned durable relational store. Candidate records include agent definitions and configurations, conversations and messages, execution histories and steps, tool invocations, provider usage, and knowledge-source metadata. The identity and isolation model, storage for document content and embeddings, and memory representation are TBD.

```mermaid
erDiagram
  CONVERSATION ||--o{ MESSAGE : contains
  CONVERSATION ||--o{ EXECUTION : may_have
  AGENT_DEFINITION ||--o{ EXECUTION : runs
  EXECUTION ||--o{ EXECUTION_STEP : contains
  EXECUTION_STEP ||--o{ TOOL_INVOCATION : may_include
  EXECUTION_STEP ||--o{ USAGE_RECORD : may_report
  KNOWLEDGE_SOURCE ||--o{ KNOWLEDGE_ITEM : contains
```

This diagram illustrates candidate concepts and relationships only; it is not an approved schema. Agent-to-agent runs, message-to-execution relationships, versioning, and identity ownership are TBD.

## Design work before implementation

- Define identifiers, ownership, isolation, access paths, unique constraints, indexes, and pagination.
- Define transaction boundaries and consistency across database writes and queue submission; avoid assuming a database transaction also commits a Redis job.
- Specify migration and rollback practices, backup and restore, retention, deletion, and audit requirements.
- Decide what usage data is provider-reported versus estimated; capture pricing assumptions and currency if cost is calculated.
- Select the knowledge and vector storage approach after retrieval, scale, privacy, and operational requirements are approved.

Document actual models and migrations here as they are created.
