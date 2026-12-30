# API documentation

Status: the API exposes process health, Swagger UI, and the approved Phase 2 authentication and user/RBAC endpoints.

## Response format

Every endpoint returns the same five fields. `status` always equals the HTTP status code.

Success, where `error` is always `null`, and `data` is `null` when there is nothing to return:

```json
{ "success": true, "status": 201, "message": "User created successfully", "data": { "id": "..." }, "error": null }
```

Failure, where `data` is always `null`:

```json
{ "success": false, "status": 400, "message": "Validation failed", "data": null, "error": { "code": "BAD_REQUEST", "details": ["email must be an email"] } }
```

| Status | Used for |
| --- | --- |
| 200 | Successful reads, updates, and actions |
| 201 | A user or role was created |
| 202 | A password reset request was accepted |
| 400 | Invalid input; `error.details` lists each problem |
| 401 / 403 | Not authenticated / not permitted |
| 404 / 409 | Not found / conflicts with existing data |
| 423 | Login and passkey login only: the account is locked for 15 minutes after 5 wrong passwords; `message` gives the minutes left |
| 429 | Rate limit exceeded; see the `Retry-After` header |
| 500 / 503 | Unexpected error, with details only in the server log / required service not configured |

Lists that are paginated return `data` as `{ "items": [], "page": 1, "limit": 25, "total": 0 }`.

In the backend, `ResponseInterceptor` builds successes, `GlobalExceptionFilter` builds failures, and `@ApiResult` sets each handler's status, message, and OpenAPI schema. Services build `data` with the functions in `src/transformers`, shaped by the `*-response.dto.ts` classes in each module.

`PATCH` bodies must contain at least one field. Only `email` (users) and `description` (roles) accept `null`, which clears the value.

## Health

`GET /api/health` returns HTTP 200 with `data` of `{"status":"ok"}` when the API process responds. It does not check database, Redis, or provider readiness. Swagger UI is available at `/api/docs` unless `NODE_ENV=production`.

## Authentication and identity endpoints

All paths below are under `/api`. There is no public registration endpoint. Protected routes require `Authorization: Bearer <access-token>`.

| Method and path | Access | Behavior |
| --- | --- | --- |
| `POST /auth/login` | Public | Verify `username` and `password` and immediately issue short-lived access and refresh tokens. `username` takes a username or an email address, in any letter case. |
| `POST /auth/refresh` | Refresh token in JSON body | Rotate the refresh token; detect reuse and revoke the token family. |
| `POST /auth/logout` | Authenticated | Revoke the presented refresh session and its access tokens. |
| `GET /auth/me` | Authenticated | Return the signed-in user's own `username`, `firstName`, `lastName`, `theme` (`LIGHT` or `DARK`), and `permissions` (names; super-admins also have `*`). |
| `PATCH /auth/me` | Authenticated | Change the signed-in user's own `theme`, and return the same fields as `GET /auth/me`. Nothing else can be changed here. |
| `POST /auth/change-password` | Authenticated | Verify current password, change it, and revoke existing refresh sessions. |
| `POST /auth/forgot-password` | Public | Return a generic response and send a reset message to an eligible registered email. |
| `POST /auth/reset-password` | Public | Consume an unexpired reset token, update the password, and revoke existing sessions. |

### Passkeys

Users manage only their own passkeys. `options` and `response` are the JSON forms used by the browser's WebAuthn API. See [ADR-0005](../adr/0005-passkey-sign-in.md).

| Method and path | Access | Behavior |
| --- | --- | --- |
| `POST /auth/passkeys/login/options` | Public | Return `{ options }` with a single-use challenge, valid for 10 minutes. |
| `POST /auth/passkeys/login` | Public | Verify `response` and issue tokens, as login does. Returns 401 for any refused passkey and 423 for a locked account. |
| `POST /auth/passkeys/registration/options` | Authenticated | Verify `currentPassword` and return `{ options }`, valid for 5 minutes. |
| `POST /auth/passkeys` | Authenticated | Verify `response` and save the passkey under `name`. Returns 201, or 409 if it is already registered. |
| `GET /auth/passkeys` | Authenticated | List the user's passkeys: `id`, `name`, `createdAt`, `lastUsedAt`. |
| `DELETE /auth/passkeys/:id` | Authenticated | Remove a passkey. Existing sessions continue. |

Per-IP limits, returning HTTP 429 when exceeded: login and passkey login 10/minute; passkey login options, `GET /auth/me`, and `PATCH /auth/me` 60/minute each; passkey registration options 5/15 minutes; other passkey endpoints 30/minute; refresh 30/minute; forgot-password and change-password 5/15 minutes; reset-password 10/15 minutes. Repeat reset requests for one account within 60 seconds send no new email.

## Admin endpoints

These are used by super-admins and sub-admins. Endpoints for delivery users' own actions are not built yet.

| Method and path | Permission | Behavior |
| --- | --- | --- |
| `POST /admin/users` | `users:create`, plus `admins:create` for a sub-admin or `users:assign-role` for any other role | Create any type of user. The type comes from `role`, a role code such as `DELIVERY_USER`, `ACCOUNT_ADMIN`, or `SUB_ADMIN`. A sub-admin also needs `permissionNames`: exactly what they may do. Other roles refuse it (400). |
| `POST /admin/users/list` | `users:read` | The one list of users and admins, newest first. Returns 200 with `items`, `page`, `pageSize`, and `total`. The payload is described below. |
| `GET /admin/users/assignable-permissions` | `admins:create` | List the permissions the caller may give to a sub-admin, with `isDefault` for those in the Sub Admin role. |
| `GET /admin/users/:id` | `users:read` | Read one user or admin, including `permissions` (everything they may do) and `isAdmin`. Responses omit password and reset-token fields. |
| `PATCH /admin/users/:id` | `users:update` | Update profile fields, `status`, or both together. For an admin, super-admins only. |
| `DELETE /admin/users/:id` | `users:delete` | Soft delete. Returns 200 with `data: null`. For an admin, super-admins only. |
| `POST /admin/users/:id/roles` | `users:assign-role` | Replace the user's roles. |
| `POST /admin/users/:id/permissions` | `users:assign-permission` | Replace everything the user may do with `permissionNames`, and sign them out. The API saves the differences from their role as GRANT/DENY overrides. Refused for super-admins. |
| `POST /admin/merchants/list` | `merchants:read` | List merchants, newest first. Send `pagination` and `search`, as for users. The search covers the merchant code and name. |
| `POST /admin/merchants` | `merchants:create` | Create a merchant. The code, such as `MER-001000`, is given automatically. |
| `GET /admin/merchants/:id` | `merchants:read` | Read one merchant. |
| `PATCH /admin/merchants/:id` | `merchants:update` | Update a merchant. The code cannot be changed. |
| `DELETE /admin/merchants/:id` | `merchants:delete` | Soft delete. Returns 200 with `data: null`. |
| `GET /admin/roles`, `GET /admin/permissions` | `roles:read` | List active roles and all permissions. Each role has `isAdmin`, which tells whether it makes someone an admin. |
| `POST /admin/roles`, `PATCH /admin/roles/:id`, `POST /admin/roles/:id/permissions` | `roles:manage` | Create and change roles. The super-admin role is protected. |

The payload of `POST /admin/users/list`, where every field is optional:

```json
{
  "type": "admins",
  "pagination": { "page": 1, "pageSize": 20 },
  "search": "sara",
  "role": "SUB_ADMIN",
  "status": "ACTIVE"
}
```

- `type`: `users` returns everyone without admin access. `admins` returns every kind of admin except the caller. Without it, both are returned.
- `pagination`: `page` starts at 1. `pageSize` is 20 by default and at most 100.
- `search`: up to 100 characters. Each word must be part of the employee code, first or last name, username, or email.
- `role`: a role code.

Phone numbers and merchants:

- A phone number is two fields: the country code with its plus sign, such as `+971`, and the number without it, such as `501234567`. Users have `mobileCountryCode` and `mobileNumber`; merchants have `phoneCountryCode` and `phoneNumber`. Spaces, brackets, dashes, and a leading 0 are removed. An update must send both fields or neither. Two users cannot have the same number in the same country.
- The supported countries are the six GCC countries: the UAE, Saudi Arabia, Oman, Qatar, Bahrain, and Kuwait. Others are refused (400). They are listed in the backend's `countries.constants.ts` and the web app's `config/countries.ts`; change both together.
- The web app also checks the length for each country: 9 digits in the UAE (8 for a merchant's landline) and Saudi Arabia, and 8 in the others. The API accepts 4 to 14 digits.
- A merchant's `taxNumber` is optional. `country` decides its format: 15 digits in the UAE (TRN), and 4 to 32 letters or digits elsewhere. An update must send `country` and `taxNumber` together, with null for no tax number.
- `autoAdjust` is only saved for now. What it does to settlements is TBD.
- Two merchants may have the same name, phone, or tax number, because one company can have several branches.
- No role has the merchant permissions by default. Super-admins have access and can give the permissions to sub-admins.

Who can manage whom:

- An admin is anyone with a super-admin role, or with a `*`, `users:...`, `roles:...`, `admins:...`, or `account:...` permission from a role or a GRANT override. Admins and other users share the same endpoints; these rules decide who may use them on whom.
- Nobody can give the super-admin role to anyone, not even a super-admin (403). The same goes for the `*` permission, whether for a user or for another role; it can still be removed. The super-admin comes from the seed.
- Only super-admins can update or delete admins, change their roles or permissions, or give an existing user an admin role or permission. Others get 403.
- Super-admins can create users with every other role. A sub-admin can create sub-admins too, but only with `admins:create`, which no role has by default. They can give only permissions they hold, and never `admins:create` itself.
- Sub-admins manage delivery users, can view all users, and can edit their own profile.
- Nobody can delete themselves or change their own status (403). Only super-admins can change their own roles, and nobody can change the permissions of a super-admin.
- The last active super-admin cannot be deactivated, demoted, or deleted (409).

Status and deletion:

- Setting `status` to `INACTIVE` or `BLOCKED` signs the user out at once. Setting it to `ACTIVE` also clears a login lock.
- A deleted user is signed out, cannot log in, and no longer appears in lists or by id. The username, mobile number, and email stay reserved, so reusing one returns 409. There is no restore endpoint.

## Permissions and password reset

Permission evaluation honors an explicit user `DENY` before role grants. Detailed DTOs and response shapes are exposed in generated OpenAPI. Password reset delivery requires SMTP configuration; without it the API reports an operational error rather than silently claiming delivery.

## Contract decisions to resolve

- API versioning and correlation identifiers: TBD.
- Execution initiation, polling, streaming, cancellation, and idempotency: TBD.
- Request/response DTOs, examples, compatibility policy, and sensitive data handling: TBD.

When endpoints are implemented, document their methods, paths, permissions, schemas, status codes, errors, pagination and examples; keep generated OpenAPI and integration tests synchronized.
