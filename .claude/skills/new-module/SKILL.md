---
name: new-module
description: Create a new NestJS backend feature module for NEXTWAY with its controller, service, repository, DTOs, permissions, tests, and docs. Use when adding a new backend resource such as agencies or deliveries.
argument-hint: "[feature name]"
---

# Create a backend module

Feature requested: $ARGUMENTS

1. **Agree on the behavior.** Read the matching parts of `docs/requirements/` and `docs/design/`. If the fields, endpoints, or who may do what are not specified, ask the user before writing code.
2. **Read the reference.** Follow `apps/backend/src/modules/admin/users`, `apps/backend/src/transformers/admin`, `apps/backend/src/db/users`, and `.claude/rules/backend.md`.
3. **Database.** If the feature needs tables or columns, follow `.claude/skills/db-change/SKILL.md` first.
4. **Permissions.** Name them `<resource>:<action>`. Reuse any already in `apps/backend/prisma/seed.ts`; add missing ones there.
5. **Write the code** in `apps/backend/src`:
   - `db/<feature>/<feature>.repository.ts`, registered and exported in `db/db.module.ts`
   - `modules/<feature>/<feature>.service.ts`, `.controller.ts`, `.module.ts`, `dto/request/`, and `dto/response/`, with one DTO file per body
   - `transformers/<feature>/<name>.transformer.ts`, called by the service
   - `types/<feature>/` only for types shared between files
   - import the module in `app.module.ts`
   - for actions done by admins, use `modules/admin/<area>/` and `admin.module.ts` instead of a new module
6. **Check access** on every handler: both guards, `@RequirePermissions`, and an ownership check wherever a user may only reach some records.
7. **Test** success, invalid input, missing permission, not found, and conflict.
8. **Document** the endpoints in `docs/api/README.md`.
9. **Verify** by following `.claude/skills/verify/SKILL.md`, then summarize the endpoints and the permissions they need.
