import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { StatusScreen } from '../../../components/layout/StatusScreen';
import { Button } from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import { SignOutButton } from '../components/SignOutButton';
import { selectSessionStatus } from '../session/session.slice';
import { restoreSession } from '../session/session.thunks';

/** Settles whether the user is signed in before any page renders, so pages never flash wrongly. */
export function SessionGate() {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectSessionStatus);

  useEffect(() => {
    if (status === 'restoring') {
      // Not aborted on cleanup: the refresh token works once, so its response must be received.
      void dispatch(restoreSession());
    }
  }, [dispatch, status]);

  if (status === 'restoring') {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center gap-3 text-muted">
        <Spinner />
        Restoring your session…
      </div>
    );
  }
  if (status === 'unreachable') {
    return (
      <StatusScreen
        title="NEXTWAY can’t be reached"
        message="You are still signed in. Check your connection, then try again."
      >
        <Button onClick={() => void dispatch(restoreSession())}>Try again</Button>
        <SignOutButton />
      </StatusScreen>
    );
  }
  return <Outlet />;
}
