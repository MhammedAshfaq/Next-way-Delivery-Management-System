# Project overview

Status: Phase 1 foundation approved for implementation; the initial NEXTWAY business workflow remains a draft, while release scope and delivery priorities are TBD.

## Vision

Build an extensible, maintainable multi-AI-agent platform as a modular monolith: one application with explicit domain boundaries, a frontend, provider-independent agents, orchestration, tools, memory, knowledge retrieval, and operational infrastructure. The newly discussed business context is NEXTWAY's delivery-management operation in the UAE. How AI capabilities support that operation remains TBD.

## NEXTWAY business context

NEXTWAY acts as a delivery intermediary: its staff enter consignments, its team collects them from clients or agents, consignments pass through a NEXTWAY office or sorting hub, and its own delivery staff deliver them to recipients. COD settlement, non-COD invoicing, and returns are described in the draft [business requirements](../requirements/business-requirements.md). In that context, a client or agent is a business party, not an AI agent.

## Intended capabilities

- Register, discover, configure, execute, and coordinate specialized agents.
- Integrate OpenAI, Anthropic, Google Gemini, and Ollama through interchangeable adapters.
- Manage tools, conversations, context, memory, knowledge retrieval, execution history, usage, cost, and observability.
- Run the web application and supporting infrastructure through Docker Compose, including background processing.

These are requested capabilities, not implemented features or an approved release scope. Detailed delivery workflows, AI-agent roles, success measures, and commercial policies remain TBD.

## Requested technology stack

| Area | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, Redux Toolkit ([ADR-0004](../adr/0004-react-frontend-and-browser-session.md)) |
| Passkeys | SimpleWebAuthn in both apps ([ADR-0005](../adr/0005-passkey-sign-in.md)) |
| Sign-in background | Three.js with stored OpenStreetMap data ([ADR-0006](../adr/0006-live-city-behind-sign-in.md)) |
| Backend | Node.js, NestJS, TypeScript, Prisma ORM |
| Data and processing | PostgreSQL, Redis, BullMQ |
| AI providers | OpenAI, Anthropic, Google Gemini, Ollama |
| Infrastructure | Docker and Docker Compose |
| Testing | Jest, Supertest, Playwright |
| Documentation | Markdown, Mermaid, Swagger/OpenAPI |

The backend and frontend are independent npm projects with separate manifests, lockfiles, and installs. Authentication and global RBAC have an approved Phase 2 baseline; agency/tenant-scoped authorization, production deployment target, and retrieval/indexing technology remain TBD.

## Repository layout

The current repository contains two independently installed apps:

```text
.
├── .github/copilot-instructions.md
├── docs/
├── apps/
│   ├── backend/          # NestJS API and backend Compose infrastructure
│   │   ├── package.json
│   │   ├── package-lock.json
│   │   └── compose.yaml  # PostgreSQL, pgAdmin, Redis
│   └── frontend/         # React, Vite, and Playwright
│       ├── package.json
│       └── package-lock.json
```

Each app has its own `package.json`, lockfile, and install. The [foundation ADR](../adr/0001-foundation-workspace.md) is superseded by the [independent package ADR](../adr/0003-independent-app-packages.md). Domain module boundaries, a worker entry point, and production configuration remain undecided.

See the [requirements documents](../README.md#product-and-requirements), [architecture](../architecture/modular-monolith.md), and [roadmap](../roadmap.md).
