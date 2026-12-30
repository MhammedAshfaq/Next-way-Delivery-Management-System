# Testing strategy

Status: the foundation includes a Jest/Supertest health integration test and Playwright tests for API connectivity and the sign-in, password, and passkey pages. A virtual device stands in for Face ID. The sign-in tests simulate the auth API, so they need no database but do not detect a change in the real API. The city tests check that it can be paused, that signing in works without it, and that reduced motion turns it off; how it looks must be checked by eye on a computer with a graphics card. CI runs the build and these tests. The broader strategy remains proposed.

## Intended coverage

- Unit tests with Jest for domain rules, orchestration policies, provider normalization, and tool authorization with deterministic fakes.
- Integration tests with Jest and Supertest for NestJS validation, authorization, error contracts, persistence, transactions, and queue behavior using appropriately isolated dependencies.
- Playwright end-to-end tests for approved user journeys once a frontend and running stack exist.
- Contract tests for provider adapters and documented API behavior; avoid requiring paid external calls in routine tests.
- Security and reliability tests for prompt injection boundaries, isolation, retries, duplicate jobs, timeouts, fallback policy, and cancellation.
- Backup/restore, migration, deployment, load, and recovery verification when infrastructure and measurable targets exist.

Test data, external-provider test policy, environments, coverage goals, performance thresholds, and CI gates are TBD. Never use real credentials or sensitive production data in tests.
