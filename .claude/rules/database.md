---
paths:
  - "apps/backend/prisma/**"
  - "apps/backend/src/db/**"
---

# Database rules

- Every change to `schema.prisma` needs a new migration in `prisma/migrations`. Never edit a migration that has already been applied.
- Map names to snake_case with `@map` and `@@map`. Use UUID ids, `@db.Timestamptz(3)` timestamps, and explicit `@db.VarChar(n)` lengths that match the DTO limits.
- Keep indexes in step with the queries. When a query filters, joins, searches, or sorts in a new way, check whether an index serves it, and add a missing one in the same change.
  - Add an index only for a query that exists. Every index slows down writes and takes space, so do not add one "just in case", and do not repeat what a unique or primary key index, or the first columns of another index, already covers.
  - Avoid indexing fields that change often, such as `last_login_at`, `failed_login_attempts`, or counters. If a query really needs one, explain the cost to the user first.
  - A normal index does not help "contains" searches. Those need a trigram index (`gin_trgm_ops`), and every field in the `OR` must have one. See `users_search_idx`.
  - Prove it with `EXPLAIN ANALYZE` on a disposable database with many rows. PostgreSQL ignores indexes on small tables.
  - Creating an index blocks writes to that table until it is done. For a large production table, tell the user and plan `CREATE INDEX CONCURRENTLY` in a migration of its own.
- Tell the user before writing a migration that drops or rewrites data, and explain what would be lost.
- User queries must exclude soft-deleted rows with `deletedAt: null`.
- Register new permissions in `prisma/seed.ts` and give them only to the roles that need them. The seed must stay safe to rerun.
- Never put credentials in migrations or seed code.
- Update `docs/database/database-design.md` when the model changes.
