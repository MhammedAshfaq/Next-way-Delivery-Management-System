import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch } from '../../../app/store';
import { getErrorMessage, NotFoundError } from '../../../lib/api-client';
import { withAccessToken } from './session.thunks';

/**
 * Loads data for a page as the signed-in user. Wrap `load` in useCallback: a new function loads
 * again. The old data stays until the new data arrives.
 */
export function useAuthorizedLoad<T>(load: (token: string, signal: AbortSignal) => Promise<T>) {
  const dispatch = useAppDispatch();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    dispatch(withAccessToken((token) => load(token, controller.signal))).then(
      (loaded) => {
        if (!controller.signal.aborted) {
          setData(loaded);
          setError(null);
          setIsNotFound(false);
        }
      },
      (failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(failure));
          setIsNotFound(failure instanceof NotFoundError);
        }
      },
    );
    return () => controller.abort();
  }, [dispatch, load, attempt]);

  const reload = useCallback(() => {
    setError(null);
    setAttempt((current) => current + 1);
  }, []);

  return { data, error, isNotFound, reload };
}
