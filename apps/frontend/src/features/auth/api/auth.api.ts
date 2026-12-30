import { apiRequest } from '../../../lib/api-client';

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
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

function post<T>(path: string, body: unknown, accessToken?: string): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body, accessToken });
}
