export const ACCESS_TOKEN_TTL_SECONDS = 10 * 60;
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const LOGIN_LOCK_THRESHOLD = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
export const PASSWORD_RESET_COOLDOWN_MS = 60 * 1000;
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const JWT_ISSUER = 'nextway';
export const JWT_AUDIENCE = 'nextway-api';

const MINUTE_MS = 60 * 1000;

// Per client IP and route.
export const AUTH_RATE_LIMITS = {
  login: { default: { limit: 10, ttl: MINUTE_MS } },
  refresh: { default: { limit: 30, ttl: MINUTE_MS } },
  // Called whenever the web app opens, and an office may share one IP.
  currentUser: { default: { limit: 60, ttl: MINUTE_MS } },
  forgotPassword: { default: { limit: 5, ttl: 15 * MINUTE_MS } },
  resetPassword: { default: { limit: 10, ttl: 15 * MINUTE_MS } },
  changePassword: { default: { limit: 5, ttl: 15 * MINUTE_MS } },
};
