# Security architecture

Status: Phase 2 password authentication and authorization controls are implemented. MFA is deferred to a later development sprint; the current password-only administrator flow is not a production security approval. External delivery, production key management, retention, and operational controls must still be configured and verified before production.

## Trust boundaries and threats

The browser, API clients, model providers, retrieved documents, model output, and tool results are untrusted. The backend, worker, data stores, and internal network each need explicit authentication and authorization boundaries. Threat modeling must cover prompt injection, unauthorized tool execution, data leakage across users or tenants, queue abuse, secret exposure, denial of service, and supply-chain compromise.

## Approved identity and access controls

- User accounts are administrator-created; public registration is not exposed. Passwords use Argon2id. Login lockout is applied after repeated failures. At the project owner's request, login tells the caller when an account is locked, which also reveals that the username or email exists. Reset tokens are random, hashed at rest, and expire.
- MFA and authenticator enrollment are deferred. All roles authenticate with a username or email and a password, or with a passkey; successful login immediately issues access and refresh tokens. Administrative MFA requirements must be designed and implemented before production use.
- Access JWTs are short-lived. Refresh tokens are random opaque values returned in JSON, stored only as hashes, rotated on use, and revoked on logout/password changes. Reuse of a revoked token revokes its active token family. Access tokens carry the family ID (`sid`) and are rejected as soon as that family is revoked, including on logout, password, role, and permission changes.
- Users can add passkeys as another way to sign in; see [ADR-0005](../adr/0005-passkey-sign-in.md). Adding one requires the current password, the device must verify the user every time, and each challenge works once. Only public keys are stored. Passkeys remain valid after a password change or reset.
- The web app keeps the access token in memory and the refresh token in `sessionStorage`, so a session ends with its browser tab. Script injected into the page could read the refresh token; see [ADR-0004](../adr/0004-react-frontend-and-browser-session.md) for the trade-off. The reset page removes the token from the address bar once it has read it.
- Permissions are enforced server-side. Direct user DENY overrides role GRANT. Delegation cannot exceed the acting user's effective permissions; nobody can assign the super-admin role, or grant the `*` permission to a user or another role, through the API; ordinary administrators cannot change their own roles or overrides, remove overrides for permissions they lack, or manage a user whose access exceeds their own. The last active super-admin cannot be removed or deactivated.
- Only super-admins edit, deactivate, or delete other admins, assign admin roles, or grant admin permissions to existing users. An admin is anyone with a super-admin role or a `*`, `users:...`, `roles:...`, `admins:...`, or `account:...` permission, so admin roles created later are covered. Sub-admins manage delivery users only.
- A sub-admin with `users:create` and `admins:create` can create new sub-admins through `POST /admin/users`. They can give only permissions they hold and cannot pass on `admins:create`, so only super-admins decide who creates admins.
- Merchants have their own permissions: `merchants:create`, `merchants:read`, `merchants:update`, and `merchants:delete`. No role has them by default; super-admins give them to chosen sub-admins. Merchants cannot sign in.
- Nobody can delete themselves or change their own status.
- Deleting a user is a soft delete: the row stays, all sessions end, any reset token is cleared, and the username, mobile number, and email stay reserved.
- Password-reset delivery is email-only for the initial release; accounts requiring self-service reset must have an email. Use a configured SMTP-compatible adapter, generic public responses, and no token/credential logging.
- Authentication endpoints are rate limited per client IP. Counters are in memory, so multiple API instances require shared storage. Set `TRUST_PROXY_HOPS` to the exact number of reverse proxies; the default of 0 ignores forwarded client addresses.
- Password-reset requests are processed after the generic response, with a 60-second cooldown per account.
- Swagger is disabled when `NODE_ENV=production`, and the example JWT secret is rejected at startup.
- Important authentication and administrative actions are written to audit logs with credential-free metadata.

These are application controls, not a production deployment certification. Initial application defaults are: 10-minute access tokens, 30-day refresh sessions, 5 failed logins before a 15-minute lock, and 1-hour reset tokens.

## Controls still to configure and verify

- Supply the JWT key through protected environment configuration; production must use managed secret delivery and key rotation.
- Serve the web app over HTTPS with a Content Security Policy that allows scripts only from its own origin.
- Configure SMTP credentials and sender details before enabling password-reset delivery.
- Enforce permissions server-side for every protected operation and tool. Global RBAC is implemented; agency/tenant isolation is not part of this phase.
- Validate inputs and configuration, restrict tool capabilities and outbound access, and establish execution limits and human approval where needed.
- Protect data in transit and at rest as required; define classification, retention, deletion, backups, restore, and provider data-sharing terms.
- Minimize and redact sensitive logs and traces; define who may view execution history and audit records.
- Establish dependency/image scanning, patching, incident response, and security testing.

Audit retention, agency/tenant isolation, tool sandboxing, compliance obligations, production key rotation, and threat-model acceptance are TBD. External model use must be authorized for the data involved.
