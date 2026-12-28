---
paths:
  - "apps/frontend/src/**"
  - "apps/frontend/tests/**"
---

# Frontend rules

- Use function components, hooks, and strict TypeScript. Style with Tailwind utility classes.
- Call the API with relative `/api/...` URLs; Vite proxies them to the backend. Never hardcode the backend host.
- Treat responses as `unknown` and check their shape before use. Check `response.ok`.
- Abort in-flight requests when an effect cleans up, as `src/App.tsx` does.
- Show loading, error, and empty states. Error text should tell the user what to do next.
- Hiding a button is not access control; the backend enforces permissions.
- Never put tokens in `localStorage`, URLs, or logs. Token storage is not decided yet, so ask before building login.
- Use semantic HTML, labels on inputs, and keyboard-accessible controls.
- No router, state, form, or component library is installed. Ask before adding one.
- Cover user-visible flows in `tests/e2e` with Playwright, selecting by role or label.
