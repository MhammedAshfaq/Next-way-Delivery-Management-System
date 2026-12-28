# Docker architecture

Status: `apps/backend/compose.yaml` provides project-scoped PostgreSQL, pgAdmin, and Redis with loopback-only host ports. PostgreSQL and pgAdmin use persistent volumes. The NestJS API and frontend still run on the host; application containers and production infrastructure remain proposed.

## Intended topology

```mermaid
flowchart LR
  Browser[Browser] --> Frontend[Frontend container]
  Frontend --> API[Backend API container]
  API --> Postgres[(PostgreSQL volume)]
  API --> Redis[(Redis)]
  Redis --> Worker[Background worker container]
  Worker --> Postgres
  Worker --> Providers[AI providers / Ollama]
  API --> Providers
```

The API and worker are deployment processes of the same modular application, not independently developed services. Whether every request uses the worker and how traffic reaches the API are TBD.

## Design requirements

- Separate development and production Compose configuration; multi-stage frontend and backend images.
- Health checks and readiness, startup dependencies, internal container networking, graceful shutdown, and restart behavior.
- Persistent PostgreSQL storage; decide Redis persistence based on accepted queue recovery and data-loss requirements. Backups must be separate from a database volume.
- Validate configuration at startup; inject credentials and provider keys securely without hardcoding or committing them. Never expose backend secrets to the frontend.
- Run reviewed database migrations in a controlled deployment step before dependent application traffic; account for concurrent deploys, failures, and compatibility. Do not rely on container ordering alone as proof that migrations succeeded.
- Define image provenance, non-root execution where feasible, minimal exposed ports, and operational resource limits.

For local development, see the [README](../../README.md). The API connects to the Compose PostgreSQL service through the host-published port; pgAdmin connects over the private Compose network using host `postgres`. PostgreSQL and pgAdmin data persist in project-prefixed named volumes. Redis is ephemeral and is not connected to the API. The frontend remains host-run and does not yet have a Compose file. Production configuration and Ollama placement remain TBD. See the [deployment guide](../deployment/deployment-guide.md).
