import { Navigate, Outlet, useLocation } from 'react-router';
import { useAppSelector } from '../../../app/store';
import { selectSessionStatus } from '../session/session.slice';
import { readReturnPath } from './return-path';

/** Moves signed-in users on, which is also what completes a sign-in. */
export function GuestOnly() {
  const status = useAppSelector(selectSessionStatus);
  const location = useLocation();

  return status === 'signedIn' ? (
    <Navigate to={readReturnPath(location.state)} replace />
  ) : (
    <Outlet />
  );
}
