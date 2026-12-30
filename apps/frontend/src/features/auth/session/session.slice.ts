import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { refreshTokenStorage } from './refresh-token.storage';

/** `unreachable` means a saved session exists but the server could not confirm it. */
export type SessionStatus = 'restoring' | 'unreachable' | 'signedIn' | 'signedOut';

export type SessionEndReason = 'loggedOut' | 'expired' | 'passwordChanged' | 'passwordReset';

interface SessionState {
  status: SessionStatus;
  accessToken: string | null;
  /** Epoch milliseconds. */
  accessTokenExpiresAt: number;
  endReason: SessionEndReason | null;
}

function createInitialState(): SessionState {
  return {
    status: refreshTokenStorage.read() ? 'restoring' : 'signedOut',
    accessToken: null,
    accessTokenExpiresAt: 0,
    endReason: null,
  };
}

const sessionSlice = createSlice({
  name: 'session',
  initialState: createInitialState,
  reducers: {
    sessionStarted(
      state,
      action: PayloadAction<{ accessToken: string; accessTokenExpiresAt: number }>,
    ) {
      state.status = 'signedIn';
      state.accessToken = action.payload.accessToken;
      state.accessTokenExpiresAt = action.payload.accessTokenExpiresAt;
      state.endReason = null;
    },
    sessionEnded(state, action: PayloadAction<SessionEndReason>) {
      state.status = 'signedOut';
      state.accessToken = null;
      state.accessTokenExpiresAt = 0;
      state.endReason = action.payload;
    },
    restoreStarted(state) {
      state.status = 'restoring';
    },
    restoreFailed(state) {
      state.status = 'unreachable';
    },
  },
  selectors: {
    selectSessionStatus: (state) => state.status,
    selectSessionEndReason: (state) => state.endReason,
  },
});

export const { sessionStarted, sessionEnded, restoreStarted, restoreFailed } = sessionSlice.actions;
export const { selectSessionStatus, selectSessionEndReason } = sessionSlice.selectors;
export const sessionReducer = sessionSlice.reducer;
