# API documentation

Status: the API exposes process health, Swagger UI, and the approved Phase 2 authentication and user/RBAC endpoints.

`GET /api/health` returns HTTP 200 and `{"status":"ok"}` when the API process responds. It does not check database, Redis, or provider readiness. Swagger UI is available at `/api/docs` unless `NODE_ENV=production`.

## Authentication and identity endpoints

All paths below are under `/api`. There is no public registration endpoint. Protected routes require `Authorization: Bearer <access-token>`.

| Method and path | Access | Behavior |
| --- | --- | --- |
| `POST /auth/login` | Public | Verify username/password and immediately issue short-lived access and refresh tokens. |
| `POST /auth/refresh` | Refresh token in JSON body | Rotate the refresh token; detect reuse and revoke the token family. |
| `POST /auth/logout` | Authenticated | Revoke the presented refresh session and its access tokens. |
| `POST /auth/change-password` | Authenticated | Verify current password, change it, and revoke existing refresh sessions. |
| `POST /auth/forgot-password` | Public | Return a generic response and send a reset message to an eligible registered email. |
| `POST /auth/reset-password` | Public | Consume an unexpired reset token, update the password, and revoke existing sessions. |
| `POST /users` | Permission: `users:create` | Create a user and assign only delegable roles/permissions. |
| `GET /users`, `GET /users/:id` | Permission: `users:read` | Read users; responses omit password and reset-token fields. |
| `PATCH /users/:id` | Permission: `users:update` | Update allowed profile fields. |
| `PATCH /users/:id/status` | Permission: `users:update` | Change account status, protecting the last active super-admin. |
| `POST /users/:id/roles` | Permission: `users:assign-role` | Replace role assignments only with roles the actor is authorized to delegate. |
| `POST /users/:id/permissions` | Permission: `users:assign-permission` | Set per-user GRANT/DENY overrides, limited to delegable permissions. |
| `GET /roles`, `POST /roles`, `PATCH /roles/:id`, `POST /roles/:id/permissions` | `roles:read` / `roles:manage` | Read and manage dynamic roles/permission mappings. Super-admin role protection is enforced. |

Per-IP limits, returning HTTP 429 when exceeded: login 10/minute; refresh 30/minute; forgot-password and change-password 5/15 minutes; reset-password 10/15 minutes. Repeat reset requests for one account within 60 seconds send no new email.

User changes return HTTP 403 when the target's access exceeds the actor's. Only super-admins can change their own roles or permission overrides.

Permission evaluation honors an explicit user `DENY` before role grants. Detailed DTOs and response shapes are exposed in generated OpenAPI. Password reset delivery requires SMTP configuration; without it the API reports an operational error rather than silently claiming delivery.

## Contract decisions to resolve

- API versioning, and common error envelope: TBD.
- Consistent success and error envelopes, error codes, correlation identifiers, validation errors, and pagination: TBD.
- Execution initiation, polling, streaming, cancellation, and idempotency: TBD.
- Request/response DTOs, examples, compatibility policy, and sensitive data handling: TBD.

When endpoints are implemented, document their methods, paths, permissions, schemas, status codes, errors, pagination and examples; keep generated OpenAPI and integration tests synchronized.
