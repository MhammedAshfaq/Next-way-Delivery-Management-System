---
name: verify
description: Run the NEXTWAY builds and tests and report the results in plain language. Use after changing code, or when asked to check that the project works.
argument-hint: "[backend | frontend | all]"
---

# Verify the project

Scope: $ARGUMENTS (if empty, check the apps that changed, or both if unsure)

1. Run the checks for the scope. The backend and frontend checks are independent, so run them in parallel.
   - Backend, in `apps/backend`: `npm run build`, `npm test`
   - Frontend, in `apps/frontend`: `npm run build`
2. Run `npm run test:e2e` in `apps/frontend` when the UI, the API contract, or startup changed. It reuses servers already running on ports 3003 and 5173.
3. If database queries changed, exercise them against a disposable PostgreSQL container. Unit tests mock Prisma and miss these errors.
4. If dependencies changed, run `npm audit --omit=dev` in that app.
5. If something fails, find the cause. Fix it if your change caused it; otherwise report it. Never skip, delete, or weaken a test to make it pass.

Report each check as passed, failed, or not run, with the important part of any error and the reason for anything skipped.
