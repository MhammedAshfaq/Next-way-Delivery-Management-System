---
paths:
  - "apps/backend/src/**/*.ts"
  - "apps/backend/test/**/*.ts"
---

# Backend rules

## Structure

- Requests flow controller → service → repository. Controllers only map HTTP to a service call; business rules live in services.
- Only repositories in `src/db/<feature>/` use `PrismaService`. Register and export each one in `src/db/db.module.ts`.
- Feature code lives in `src/<feature>/` as `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.dto.ts`. Use `src/users` as the reference.

## Security

- Protected controllers use `@UseGuards(AccessTokenGuard, PermissionsGuard)` in that order, plus `@ApiBearerAuth()`.
- Every protected handler needs `@RequirePermissions('resource:action')`. `PermissionsGuard` allows the request when the decorator is missing.
- Holding a permission is not enough to act on another user. Call `RbacService.assertCanManageUser`, or `assertCanChangeAccess` for roles and permission overrides.
- Rate limit public and credential-handling endpoints with `ThrottlerGuard` and `@Throttle`.
- Select returned fields explicitly. Never return or log password hashes, tokens, or secrets.
- Public auth responses must not reveal whether an account exists, through either content or timing.

## Data and errors

- Validate all input with class-validator DTOs, including maximum lengths. Unknown fields are rejected globally.
- Use a transaction when writes must succeed together, and record important changes with `AuditRepository.record(..., transaction)` inside it.
- Guard against races with conditional `updateMany` calls or row locks, not a read followed by a write.
- Raw SQL must be a parameterized tagged template. Cast `void` results, for example `pg_advisory_xact_lock(...)::text`; Prisma cannot read them.
- Wrap writes that can violate unique constraints in `withUniqueConstraintTranslation`, and map the error to `ConflictException` in the service.

## Tests

- Put `*.spec.ts` beside the code. Cover the denied and failing paths, not just success.
- When an endpoint changes, update its Swagger decorators and `docs/api/README.md`.
