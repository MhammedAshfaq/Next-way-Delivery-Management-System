import type { AuthenticationResponseJSON } from '@simplewebauthn/browser';
import type { AppThunk } from '../../../app/store';
import { ApiError } from '../../../lib/api-client';
import {
  authApi,
  type ChangePasswordRequest,
  type LoginRequest,
  type ResetPasswordRequest,
  type TokenResponse,
} from '../api/auth.api';
import { passkeysApi } from '../api/passkeys.api';
import { refreshTokenStorage } from './refresh-token.storage';
import {
  restoreFailed,
  restoreStarted,
  sessionEnded,
  type SessionEndReason,
  sessionStarted,
} from './session.slice';

// These are plain thunks rather than createAsyncThunk, which would copy passwords and
// refresh tokens into Redux actions.

const EXPIRY_MARGIN_MS = 30_000;

/** The API also answers 401 for a wrong current password, so the message tells them apart. */
const ACCESS_TOKEN_REJECTED_MESSAGE = 'A valid access token is required';

/** Refresh tokens work once, and a second use revokes the session, so callers share one request. */
let refreshInFlight: Promise<string> | null = null;

export const login =
  (credentials: LoginRequest): AppThunk<Promise<void>> =>
  async (dispatch) => {
    dispatch(startSession(await authApi.login(credentials)));
  };

export const loginWithPasskey =
  (response: AuthenticationResponseJSON): AppThunk<Promise<void>> =>
  async (dispatch) => {
    dispatch(startSession(await passkeysApi.login(response)));
  };

export const restoreSession = (): AppThunk<Promise<void>> => async (dispatch) => {
  dispatch(restoreStarted());
  try {
    await dispatch(refreshAccessToken());
  } catch (error) {
    if (!isSessionRejected(error)) {
      dispatch(restoreFailed());
    }
  }
};

export const logout = (): AppThunk<Promise<void>> => async (dispatch) => {
  try {
    await dispatch(
      withAccessToken(async (accessToken) => {
        const refreshToken = refreshTokenStorage.read();
        if (refreshToken) {
          await authApi.logout(refreshToken, accessToken);
        }
      }),
    );
  } catch (error) {
    // This device is signed out either way; the server session then ends when it expires.
    console.error('Server logout failed with status:', error instanceof ApiError ? error.status : 'unknown');
  } finally {
    dispatch(endSession('loggedOut'));
  }
};

export const changePassword =
  (request: ChangePasswordRequest): AppThunk<Promise<void>> =>
  async (dispatch) => {
    await dispatch(withAccessToken((accessToken) => authApi.changePassword(request, accessToken)));
    dispatch(endSession('passwordChanged'));
  };

export const resetPassword =
  (request: ResetPasswordRequest): AppThunk<Promise<void>> =>
  async (dispatch) => {
    await authApi.resetPassword(request);
    dispatch(endSession('passwordReset'));
  };

/** Runs a protected API call with a current access token. Use it for every signed-in request. */
export const withAccessToken =
  <T>(call: (accessToken: string) => Promise<T>): AppThunk<Promise<T>> =>
  async (dispatch, getState) => {
    const { accessToken, accessTokenExpiresAt } = getState().session;
    const isCurrent = accessTokenExpiresAt - EXPIRY_MARGIN_MS > Date.now();
    const token = accessToken && isCurrent ? accessToken : await dispatch(refreshAccessToken());
    try {
      return await call(token);
    } catch (error) {
      if (!isAccessTokenRejected(error)) {
        throw error;
      }
      return call(await dispatch(refreshAccessToken()));
    }
  };

const refreshAccessToken = (): AppThunk<Promise<string>> => (dispatch) => {
  refreshInFlight ??= dispatch(requestNewTokens()).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
};

const requestNewTokens = (): AppThunk<Promise<string>> => async (dispatch) => {
  try {
    const refreshToken = refreshTokenStorage.read();
    if (!refreshToken) {
      throw new ApiError('Your session has ended. Please sign in again.', 401);
    }
    const tokens = await authApi.refresh(refreshToken);
    dispatch(startSession(tokens));
    return tokens.accessToken;
  } catch (error) {
    if (isSessionRejected(error)) {
      dispatch(endSession('expired'));
    }
    throw error;
  }
};

const startSession =
  (tokens: TokenResponse): AppThunk =>
  (dispatch) => {
    refreshTokenStorage.write(tokens.refreshToken);
    dispatch(
      sessionStarted({
        accessToken: tokens.accessToken,
        accessTokenExpiresAt: Date.now() + tokens.expiresIn * 1000,
      }),
    );
  };

const endSession =
  (reason: SessionEndReason): AppThunk =>
  (dispatch) => {
    refreshTokenStorage.clear();
    dispatch(sessionEnded(reason));
  };

/** 400 means the stored token is malformed. Network, rate-limit, and server errors keep the session. */
function isSessionRejected(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 400);
}

function isAccessTokenRejected(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 401 &&
    error.message === ACCESS_TOKEN_REJECTED_MESSAGE
  );
}
