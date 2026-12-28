# Development guidelines

## Change workflow

1. Inspect existing code and relevant documentation; identify module ownership and dependencies.
2. Clarify unclear behavior and propose consequential designs before implementation.
3. Update requirements and design documentation as appropriate; record consequential decisions as ADRs.
4. Implement a focused change, add meaningful unit and integration tests, and run relevant validation.
5. Review security, errors, observability, and documentation against the actual behavior.

Initial documentation and the Phase 1 foundation were approved for implementation on 2026-12-23. Later product and architecture decisions still require approval.

## Engineering standards

- Use strict TypeScript and avoid unnecessary `any`; validate external input with DTOs.
- Keep NestJS controllers thin, use dependency injection, and keep domain and application logic within explicit module boundaries.
- Isolate provider SDKs behind adapters; do not hardcode providers, models, secrets, or credentials into business logic.
- Use consistent response, pagination, and exception conventions once approved. Surface failures; do not replace them with success-shaped defaults.
- Use transactions where needed, avoid duplicated queries, and evaluate indexes with actual access patterns.
- Use structured logging with correlation and appropriate redaction; do not log secrets or sensitive prompts by default.
- Maintain unit and integration tests; test external dependencies through controlled fakes or isolated environments.
- Use environment-based configuration with validation, least privilege, and secure secret delivery.

The backend and frontend are independent npm projects with separate lockfiles. GitHub Actions installs and validates each app separately; see the [README](../../README.md) for local commands. Formatting, linting, and branching policies remain TBD. See [Copilot instructions](../../.github/copilot-instructions.md).
