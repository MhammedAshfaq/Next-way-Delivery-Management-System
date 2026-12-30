# ADR-0004: React frontend and browser session

- Status: Accepted
- Date: 2026-12-29
- Decision owners: NEXTWAY project stakeholders
- Related requirements and ADRs: [Project overview](../overview/project-overview.md), [frontend architecture](../architecture/frontend-architecture.md), [security architecture](../security/security-architecture.md)

## Context and problem

The project owner asked whether the frontend should use React or Angular, taking server-side rendering into account. Building the sign-in pages also required decisions on supporting libraries and on where the browser keeps the session.

## Decision drivers

- NEXTWAY is an internal tool used after signing in. Search engines never see it, so server-side rendering has little value.
- The backend already returns the refresh token in JSON, rotates it on every use, and ends the session if one is used twice.
- Keep dependencies few and the existing Vite, TypeScript, and Tailwind setup.

## Options considered

### Framework

Both frameworks render in the browser by default, and both can render on a server (React through a framework such as Next.js, Angular through `@angular/ssr`). Server-side rendering is therefore not a reason to pick either one.

| Option | Benefits | Trade-offs / risks |
| --- | --- | --- |
| React as a browser-rendered app | Already set up and tested here; static files are simple to host | Routing and state need separate libraries and agreed conventions |
| Angular | Routing, forms, and dependency injection included; resembles NestJS | Means replacing the working frontend for no product benefit |
| React with server-side rendering | Faster first paint on public pages | Another server to run and secure, with no public pages to benefit |

### Session storage

| Option | Benefits | Trade-offs / risks |
| --- | --- | --- |
| Access token in memory, refresh token in `sessionStorage` | Works with the current API; survives a reload; ends with the tab | Script injected into the page could read the refresh token |
| Refresh token in an `HttpOnly` cookie | Page scripts can never read it | Needs changes to login, refresh, and logout, plus CSRF protection |
| Memory only | Nothing stored | Sign in again after every reload |

## Decision

Keep React as a browser-rendered single-page app. Use React Router for pages and Redux Toolkit for session state. Keep the access token in memory and the refresh token in `sessionStorage`. Animations use CSS only, with no animation library; [ADR-0006](./0006-live-city-behind-sign-in.md) later made one exception, the city behind the sign-in pages.

## Consequences

- Positive: No backend change was needed, and the frontend deploys as static files.
- Negative and operational implications: Users sign in again in each new tab. Duplicating a tab copies its refresh token, so when both tabs refresh, the backend treats it as token reuse and signs both out.
- Security, data, migration, and testing implications: Preventing script injection is essential. Production must send a Content Security Policy; see the [deployment guide](../deployment/deployment-guide.md).

## Approval and follow-up

On 2026-12-29 the project owner delegated the framework choice, and approved the libraries and the session storage. Revisit session storage in favor of an `HttpOnly` cookie before exposing the app to clients or recipients, or if users need to stay signed in across tabs. Revisit server-side rendering if public pages, such as parcel tracking, are approved.
