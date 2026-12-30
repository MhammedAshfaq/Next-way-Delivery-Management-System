import { Button } from '../../../components/ui/Button';
import { useSignOut } from '../session/useSignOut';

/** For pages without the menu. The menu has its own sign-out entry. */
export function SignOutButton() {
  const { signOut, isSigningOut } = useSignOut();

  return (
    <Button variant="onInk" onClick={signOut} isLoading={isSigningOut} loadingLabel="Signing out…">
      Sign out
    </Button>
  );
}
