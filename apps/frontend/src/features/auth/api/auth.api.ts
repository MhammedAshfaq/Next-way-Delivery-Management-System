import { apiRequest } from '../../../lib/api-client';
import { isTheme, type Theme } from '../../../lib/theme';

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
}

/** The API also returns the username, which no page shows. */
export interface CurrentUser {
  firstName: string;
  lastName: string;
  theme: Theme;
  /** For deciding what to show. The API checks permissions itself. See `hasPermission`. */
  permissions: string[];
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export const authApi = {
  login: (body: LoginRequest) => post<unknown>('/auth/login', body).then(parseTokenResponse),

  refresh: (refreshToken: string) =>
    post<unknown>('/auth/refresh', { refreshToken }).then(parseTokenResponse),

  logout: (refreshToken: string, accessToken: string) =>
    post<null>('/auth/logout', { refreshToken }, accessToken),

  currentUser: (accessToken: string, signal: AbortSignal) =>
    apiRequest<unknown>('/auth/me', { accessToken, signal }).then(parseCurrentUser),

  updateCurrentUser: (body: { theme: Theme }, accessToken: string) =>
    apiRequest<unknown>('/auth/me', { method: 'PATCH', body, accessToken }),

  changePassword: (body: ChangePasswordRequest, accessToken: string) =>
    post<null>('/auth/change-password', body, accessToken),

  forgotPassword: (email: string) => post<null>('/auth/forgot-password', { email }),

  resetPassword: (body: ResetPasswordRequest) => post<null>('/auth/reset-password', body),
};

/** A session must never start from a malformed response. */
export function parseTokenResponse(data: unknown): TokenResponse {
  if (
    typeof data === 'object' &&
    data !== null &&
    'accessToken' in data &&
    typeof data.accessToken === 'string' &&
    'refreshToken' in data &&
    typeof data.refreshToken === 'string' &&
    'expiresIn' in data &&
    typeof data.expiresIn === 'number'
  ) {
    const { accessToken, refreshToken, expiresIn } = data;
    return { accessToken, refreshToken, expiresIn };
  }
  throw new Error('The API returned an unexpected token response');
}

function parseCurrentUser(data: unknown): CurrentUser {
  if (
    typeof data === 'object' &&
    data !== null &&
    'firstName' in data &&
    typeof data.firstName === 'string' &&
    'lastName' in data &&
    typeof data.lastName === 'string' &&
    'theme' in data &&
    isTheme(data.theme) &&
    'permissions' in data &&
    Array.isArray(data.permissions)
  ) {
    const { firstName, lastName, theme } = data;
    const permissions = data.permissions.filter((name) => typeof name === 'string');
    return { firstName, lastName, theme, permissions };
  }
  throw new Error('The API returned an unexpected current user');
}

function post<T>(path: string, body: unknown, accessToken?: string): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body, accessToken });
}
