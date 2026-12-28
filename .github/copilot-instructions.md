# Copilot instructions

- Read the relevant documents in `docs/` and inspect existing code before making changes.
- Keep documentation aligned with changes to requirements, architecture, APIs, data, AI behavior, and deployment.
- The target is a modular monolith using the stack described in `docs/overview/project-overview.md`. Do not introduce microservices or silently change an architectural decision.
- Treat proposed designs as provisional and TBD items as unresolved. Ask for clarification before making significant product, security, or architecture decisions.
- Record consequential architectural decisions using `docs/adr/template.md`; label them proposed until approved.
- Use strict TypeScript, dependency injection, validated DTOs, thin controllers, clear module boundaries, and provider-independent agent interfaces.
- Avoid unnecessary abstractions, duplicated logic, hardcoded credentials, and provider-specific logic in agents or orchestration.
- Handle errors explicitly; use structured logs without exposing secrets or sensitive content.
- Add focused unit and integration tests for meaningful behavior and run the relevant available checks.
- Do not implement application features until the initial documentation and roadmap are approved.
