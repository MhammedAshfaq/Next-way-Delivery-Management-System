import { useEffect, useRef, useState } from 'react';
import { useAppDispatch } from '../../../app/store';
import { applyTheme, readSavedTheme, type Theme } from '../../../lib/theme';
import { authApi, type CurrentUser } from '../api/auth.api';
import { withAccessToken } from './session.thunks';

/** The user's light or dark theme. A change shows at once and is saved to their account. */
export function useTheme(user: CurrentUser | null) {
  const dispatch = useAppDispatch();
  const [chosen, setChosen] = useState<Theme | null>(null);
  const [initial] = useState(readSavedTheme);
  const [hasSaveFailed, setHasSaveFailed] = useState(false);
  const isSaving = useRef(false);
  const theme = chosen ?? user?.theme ?? initial;

  useEffect(() => applyTheme(theme), [theme]);

  async function toggleTheme(): Promise<void> {
    // One save at a time, so that an older one cannot arrive last.
    if (isSaving.current) {
      return;
    }
    isSaving.current = true;
    const next = theme === 'DARK' ? 'LIGHT' : 'DARK';
    setChosen(next);
    setHasSaveFailed(false);
    try {
      await dispatch(withAccessToken((token) => authApi.updateCurrentUser({ theme: next }, token)));
    } catch {
      setChosen(theme);
      setHasSaveFailed(true);
    } finally {
      isSaving.current = false;
    }
  }

  return { theme, toggleTheme, hasSaveFailed };
}
