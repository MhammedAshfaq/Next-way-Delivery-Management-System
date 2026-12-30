import { useState } from 'react';
import { Link, Outlet } from 'react-router';
import { Logo } from '../components/brand/Logo';
import { MenuButton, MenuLink } from '../components/layout/MenuItem';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ROUTES } from '../config/routes';
import { useSignOut } from '../features/auth/session/useSignOut';

/**
 * Frame for every signed-in page. The menu is on the left, and on phones it is a bar at the bottom.
 * New sections go after Home.
 */
export function AppLayout() {
  const { signOut, isSigningOut } = useSignOut();
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15.5rem_minmax(0,1fr)]">
      <header className="on-ink bg-ink md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:overflow-y-auto md:px-4 md:pt-7 md:pb-6">
        <div className="flex px-6 py-5 md:px-3 md:py-0">
          <Link to={ROUTES.home} aria-label="NEXTWAY home" className="flex rounded">
            <Logo />
          </Link>
        </div>
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-20 flex gap-1 bg-ink px-3 py-2 md:static md:mt-8 md:flex-1 md:flex-col md:p-0"
        >
          <MenuLink to={ROUTES.home} label="Home" icon="home" end />
          <div className="contents md:mt-auto md:flex md:flex-col md:gap-1 md:border-t md:border-ink-line md:pt-4">
            <MenuLink to={ROUTES.settings} label="Settings" icon="settings" />
            <MenuButton
              label="Sign out"
              icon="signOut"
              aria-haspopup="dialog"
              onClick={() => setIsConfirming(true)}
            />
          </div>
        </nav>
      </header>
      <main className="max-w-300 px-6 pt-8 pb-28 md:px-12 md:py-10">
        <Outlet />
      </main>
      <ConfirmDialog
        isOpen={isConfirming}
        title="Do you want to sign out?"
        description="Anything you haven’t saved on this page will be lost."
        confirmLabel="Sign out"
        busyLabel="Signing out…"
        cancelLabel="Stay signed in"
        isBusy={isSigningOut}
        onConfirm={signOut}
        onCancel={() => setIsConfirming(false)}
      />
    </div>
  );
}
