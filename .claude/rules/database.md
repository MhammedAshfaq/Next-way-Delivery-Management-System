---
paths:
  - "apps/backend/prisma/**"
  - "apps/backend/src/db/**"
---

# Database rules

- Every change to `schema.prisma` needs a new migration in `prisma/migrations`. Never edit a migration that has already been applied.
- Map names to snake_case with `@map` and `@@map`. Use UUID ids, `@db.Timestamptz(3)` timestamps, and explicit `@db.VarChar(n)` lengths that match the DTO limits.
- Add indexes for real query patterns, including foreign keys used in lookups.
- Tell the user before writing a migration that drops or rewrites data, and explain what would be lost.
- User queries must exclude soft-deleted rows with `deletedAt: null`.
- Register new permissions in `prisma/seed.ts` and give them only to the roles that need them. The seed must stay safe to rerun.
- Never put credentials in migrations or seed code.
- Update `docs/database/database-design.md` when the model changes.
