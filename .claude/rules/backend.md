---
paths:
  - "apps/backend/src/**/*.ts"
  - "apps/backend/test/**/*.ts"
---

# Backend rules

## Structure

- Requests flow controller → service → repository. Controllers only map HTTP to a service call; business rules live in services.
- Only repositories in `src/db/<feature>/` use `PrismaService`. Register and export each one in `src/db/db.module.ts`.
- Feature code lives in `src/modules/<feature>/`: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.constants.ts`, `dto/request/`, and `dto/response/`, with one DTO file per body. Add `guards/` and `decorators/` when needed. Use `src/modules/admin/users` as the reference.
- Actions done by super-admins or sub-admins go in `src/modules/admin/<area>/`, named `admin-<area>.*`, with URLs under `admin/<area>`. Register them in `admin.module.ts`. Actions users do for themselves go in their own module.
- Response mapping lives in `src/transformers/<feature>/`, shared types in `src/types/<feature>/`, and code that belongs to no feature in `src/common/`. `<feature>` matches the module name. Create a folder only when it has content.
- Every API lives under `src/modules`. Infrastructure without an API, such as `src/mailer` and `src/db`, stays outside it.
- A handler is one line: `return this.<feature>Service.<action>(dto, actor)`. Do not read `request`, unpack DTO fields, or call a transformer in a controller.
- Service methods take the route id if there is one, then the DTO, then the request context. Use `@CurrentActor()` on protected endpoints and `@CurrentClient()` on public ones.
- Name injected dependencies after their class: `authService`, `usersRepository`.

## Responses

- Every handler uses `@ApiResult({ message, status, type })`. It defaults to 200; use `HttpStatus.CREATED` when a resource is created. Do not add `@HttpCode` or `@ApiOkResponse` as well.
- Services return the response DTO, which becomes `data`. `ResponseInterceptor` adds `success`, `status`, `message`, and `error`.
- Every API that returns data has its own transformer function named `<action>Transformer`, such as `loginTransformer` or `createUserTransformer`, called by the service. Functions with the same shape share a private `map...` helper that lists each field. Never return a database record directly.
- Every message comes from `SUCCESS_MESSAGES` or `ERROR_MESSAGES` in `src/common/constants/messages.constants.ts`. Never write message text in a controller, service, or guard.
- Report failures by throwing a NestJS `HttpException` subclass with a clear message. `GlobalExceptionFilter` formats it.

## Security

- Protected controllers use `@UseGuards(AccessTokenGuard, PermissionsGuard)` in that order, plus `@ApiBearerAuth()`.
- Every protected handler needs `@RequirePermissions('resource:action')`. `PermissionsGuard` allows the request when the decorator is missing.
- Holding a permission is not enough to act on another user. Call `RbacService.assertCanManageUser`, or `assertCanChangeAccess` for roles and permission overrides.
- Rate limit public and credential-handling endpoints with `ThrottlerGuard` and `@Throttle`.
- Select returned fields explicitly. Never return or log password hashes, tokens, or secrets.
- Public auth responses must not reveal whether an account exists, through either content or timing. The one approved exception is the locked-account response (423) on login.

## Data and errors

- Validate all input with class-validator DTOs, including maximum lengths. Unknown fields are rejected globally. In update DTOs use `@OptionalNotNull()` unless null is a meaningful value; `@IsOptional()` also lets null through.
- Name DTO files `*.dto.ts`: the Swagger plugin in `nest-cli.json` documents request bodies from them.
- Use a transaction when writes must succeed together, and record important changes with `AuditRepository.record(..., transaction)` inside it.
- Guard against races with conditional `updateMany` calls or row locks, not a read followed by a write.
- Raw SQL must be a parameterized tagged template. Cast `void` results, for example `pg_advisory_xact_lock(...)::text`; Prisma cannot read them.
- Wrap writes that can violate unique constraints in `withUniqueConstraintTranslation`, and map the error to `ConflictException` in the service.

## Tests

- Put `*.spec.ts` beside the code. Cover the denied and failing paths, not just success.
- When an endpoint changes, update its Swagger decorators and `docs/api/README.md`.
