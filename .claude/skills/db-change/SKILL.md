---
name: db-change
description: Change the NEXTWAY PostgreSQL schema safely with Prisma, covering the schema edit, migration, and checks. Use when adding or changing tables, columns, indexes, or enums.
argument-hint: "[what to change]"
---

# Change the database schema

Change requested: $ARGUMENTS

Run commands from `apps/backend`.

1. Read `prisma/schema.prisma`, the latest migrations, and `.claude/rules/database.md`.
2. Tell the user what will change. If existing data could be lost, or a required column is added to a table that may have rows, explain the effect and get approval first.
3. Check the indexes against the index rules in `.claude/rules/database.md`: add the ones the queries need, and none that they do not. Tell the user about existing indexes that nothing uses; do not drop them without approval.
4. Edit `prisma/schema.prisma`, then run `npx prisma validate`.
5. Ask the user before running the next command, because it changes their local `nextway` database:
   `npm run prisma:migrate:dev -- --name <describe_change> --create-only`
   `--create-only` writes the new migration without applying it, but Prisma first applies any older pending migrations. If Prisma asks to reset the database, stop and tell the user. Never accept a reset.
6. Read the generated SQL. Look for unexpected drops, and for renames written as drop-and-add. Prisma cannot express check constraints or sequences, so make sure existing ones survive.
7. Test every migration from scratch on a disposable PostgreSQL container that you start yourself, on a free port and with a different name. Pass its `DATABASE_URL` on the command line, run `npm run prisma:migrate:deploy`, then stop only that container.
8. With the user's approval, apply it to their database with `npm run prisma:migrate:deploy`, then run `npm run prisma:generate`.
9. Update the affected repositories, DTOs, tests, and `docs/database/database-design.md`.
10. Verify by following `.claude/skills/verify/SKILL.md`.
