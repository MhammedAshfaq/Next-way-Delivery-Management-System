import { useEffect, useState } from 'react';
import { useAppDispatch } from '../../../app/store';
import { authApi, type CurrentUser } from '../api/auth.api';
import { withAccessToken } from './session.thunks';

/** The signed-in user. `user` is null while loading and after a failure. */
export function useCurrentUser(): { user: CurrentUser | null; hasFailed: boolean } {
  const dispatch = useAppDispatch();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    dispatch(withAccessToken((token) => authApi.currentUser(token, controller.signal))).then(
      setUser,
      () => {
        if (!controller.signal.aborted) {
          setHasFailed(true);
        }
      },
    );
    return () => controller.abort();
  }, [dispatch]);

  return { user, hasFailed };
}
