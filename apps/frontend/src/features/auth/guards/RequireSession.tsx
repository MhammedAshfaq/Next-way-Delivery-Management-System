import { Navigate, Outlet, useLocation } from 'react-router';
import { useAppSelector } from '../../../app/store';
import { ROUTES } from '../../../config/routes';
import { selectSessionEndReason, selectSessionStatus } from '../session/session.slice';
import type { ReturnState } from './return-path';

/**
 * Sends signed-out visitors to sign in. This only decides what to show: the backend enforces
 * access to data.
 */
export function RequireSession() {
  const status = useAppSelector(selectSessionStatus);
  const endReason = useAppSelector(selectSessionEndReason);
  const { pathname, search } = useLocation();

  if (status === 'signedIn') {
    return <Outlet />;
  }
  // After a deliberate sign-out the next person may be someone else, so they start at home.
  const wasInterrupted = endReason === null || endReason === 'expired';
  const state: ReturnState | undefined = wasInterrupted
    ? { returnTo: `${pathname}${search}` }
    : undefined;
  return <Navigate to={ROUTES.login} replace state={state} />;
}
