# ADR-0005: Passkey sign-in

- Status: Accepted
- Date: 2026-12-29
- Decision owners: NEXTWAY project stakeholders
- Related requirements and ADRs: [Security architecture](../security/security-architecture.md), [API](../api/README.md), [ADR-0004](./0004-react-frontend-and-browser-session.md)

## Context and problem

Users forget usernames and passwords. The project owner asked for sign-in with Face ID, a fingerprint, or the device's screen lock, as other applications offer.

## Decision drivers

- Work on iPhone, Mac, Android, and Windows without a separate app.
- Keep a way in for someone who loses their device.
- Do not write security checks by hand.

## Options considered

| Option | Benefits | Trade-offs / risks |
| --- | --- | --- |
| Passkeys alongside passwords | No password to remember, guess, or type into a fake website; the password remains as a fallback | Accounts are still exposed to password attacks |
| Passkeys only | Strongest | A lost device locks the user out until a recovery process exists |
| Rely on saved passwords | Nothing to build | Still a password; depends on each user's password manager |

## Decision

Add passkeys (the WebAuthn standard) alongside passwords, using SimpleWebAuthn in both apps.

- Adding a passkey requires the current password.
- Every passkey sign-in requires the device to verify the user.
- The username field offers passkeys in the browser's suggestions, and a button does the same.
- A passkey sign-in creates the same session as a password sign-in, and does not get around a blocked or locked account.

## Consequences

- Positive: Sign-in without typing. The database holds only public keys, which are useless to someone who steals them.
- Negative and operational implications: Passkeys belong to the domain in `WEB_APP_ORIGIN`. Changing the domain makes all of them unusable, and users must add new ones. They do not work on IP addresses.
- Security, data, migration, and testing implications: Passkeys stay valid when a password is changed or reset. If an account may have been misused, its passkeys must be reviewed too. Administrators cannot yet see or remove another user's passkeys; blocking the user stops all sign-ins. The migration only adds two tables.

## Approval and follow-up

The project owner approved this design, the tables, and the library on 2026-12-29. Still to decide: whether a passkey satisfies the administrator MFA requirement, whether a password reset should remove passkeys, and whether administrators can remove a user's passkeys.
