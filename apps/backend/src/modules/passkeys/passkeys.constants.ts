const MINUTE_MS = 60 * 1000;

/** The name shown in the device's passkey prompt. */
export const PASSKEY_APP_NAME = 'NEXTWAY';
export const PASSKEY_NAME_MAX_LENGTH = 60;
export const PASSKEY_REGISTRATION_TTL_MS = 5 * MINUTE_MS;
/** Longer than registration because the login page asks for a challenge as soon as it opens. */
export const PASSKEY_LOGIN_TTL_MS = 10 * MINUTE_MS;

// Per client IP and route.
export const PASSKEY_RATE_LIMITS = {
  // Called on every visit to the login page, and an office may share one IP.
  loginOptions: { default: { limit: 60, ttl: MINUTE_MS } },
  login: { default: { limit: 10, ttl: MINUTE_MS } },
  // Checks the current password, so it is as strict as change-password.
  registrationOptions: { default: { limit: 5, ttl: 15 * MINUTE_MS } },
};
