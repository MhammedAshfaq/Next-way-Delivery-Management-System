---
paths:
  - "apps/frontend/src/**"
  - "apps/frontend/tests/**"
---

# Frontend rules

- Use function components, hooks, and strict TypeScript. Style with Tailwind utility classes.
- Call the API with relative `/api/...` URLs; Vite proxies them to the backend. Never hardcode the backend host.
- Treat responses as `unknown` and check their shape before use. Check `response.ok`.
- Follow the layout in `docs/architecture/frontend-architecture.md`. Reuse `src/components/ui`, `useForm`, and the theme colors in `src/style.css` before adding new ones.
- Call the API only through `src/lib/api-client.ts`, and wrap signed-in calls in `withAccessToken`.
- Abort in-flight requests when an effect cleans up by passing `signal`. Token refresh is the exception: its response must always be received.
- Animate with CSS only, use `motion-safe:`, and never delay a request or a click for an animation. The one exception to CSS is `features/city-scene` (ADR-0006); do not use Three.js elsewhere without asking.
- After changing how the city looks, run `node scripts/render-city-stills.mjs` and look at both pictures. Keep the OpenStreetMap credit.
- Show loading, error, and empty states. Error text should tell the user what to do next.
- Hiding a button is not access control; the backend enforces permissions.
- Never put tokens in `localStorage`, URLs, or logs. The access token stays in memory and the refresh token in `sessionStorage` (ADR-0004); ask before changing this.
- Use semantic HTML, labels on inputs, and keyboard-accessible controls.
- React Router, Redux Toolkit, SimpleWebAuthn, and Three.js are the approved libraries. Ask before adding another, including for forms, components, or animation.
- Cover user-visible flows in `tests/e2e` with Playwright, selecting by role or label.
