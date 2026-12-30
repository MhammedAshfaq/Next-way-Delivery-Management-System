import { useState } from 'react';
import { useAppDispatch } from '../../../app/store';
import { logout } from './session.thunks';

export function useSignOut() {
  const dispatch = useAppDispatch();
  const [isSigningOut, setIsSigningOut] = useState(false);

  function signOut(): void {
    setIsSigningOut(true);
    // Never rejects: this device is signed out even when the server cannot be reached.
    void dispatch(logout());
  }

  return { signOut, isSigningOut };
}
