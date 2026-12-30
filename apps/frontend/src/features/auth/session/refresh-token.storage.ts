/**
 * Keeps the refresh token for the life of the browser tab: it survives a reload and is
 * gone once the tab closes. The access token is never stored; it lives in memory only.
 */
const STORAGE_KEY = 'nextway.refresh-token';

export const refreshTokenStorage = {
  read: (): string | null => sessionStorage.getItem(STORAGE_KEY),
  write: (token: string): void => sessionStorage.setItem(STORAGE_KEY, token),
  clear: (): void => sessionStorage.removeItem(STORAGE_KEY),
};
