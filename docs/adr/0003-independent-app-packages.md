# ADR-0003: Independent backend and frontend npm packages

- Status: Accepted
- Date: 2026-12-27
- Decision owners: NEXTWAY project stakeholders
- Related requirements and ADRs: [Project overview](../overview/project-overview.md), [ADR-0001](./0001-foundation-workspace.md)

## Context and problem

The npm workspace centralized package installation and hoisted dependencies at the repository root. The project owner requested that backend and frontend dependencies and execution remain localized to each application.

## Decision drivers

- Install, build, test, and run either application from its own directory.
- Keep each application's dependency manifest, lockfile, and installed modules within that application.
- Keep backend Compose infrastructure under `apps/backend`.

## Options considered

| Option | Benefits | Trade-offs / risks |
| --- | --- | --- |
| Independent npm projects under `apps/backend` and `apps/frontend` | Clear ownership and isolated installs; each app can be used from its own directory | Duplicated transitive packages, separate dependency updates, and no root-level npm orchestration |
| npm workspaces with a shared root lockfile and hoisted dependencies | One install and coordinated dependency resolution | App commands and dependency installation are less isolated |

## Decision

Use independent npm projects. Each app owns its `package.json`, `package-lock.json`, `node_modules`, and npm scripts. Run npm commands from that app's directory. Place Playwright and end-to-end tests under the frontend package, while CI installs and validates both apps separately. Do not keep a root npm manifest or lockfile.

## Consequences

- Positive: Developers can install and operate backend and frontend independently; npm dependency resolution no longer depends on workspace hoisting.
- Negative and operational implications: Dependencies may be duplicated and drift between apps; CI and local workflows must invoke each app separately.
- Security, data, migration, and testing implications: Keep security overrides with the app that owns the affected dependency, commit both lockfiles, and continue running backend unit tests and frontend end-to-end tests independently.

## Approval and follow-up

The project owner selected and approved this package layout on 2026-12-27. Revisit if shared packages or root-level orchestration become necessary.
