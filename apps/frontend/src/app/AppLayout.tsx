import { type CSSProperties, useState } from 'react';
import { Link, Outlet, useMatches } from 'react-router';
import { Logo } from '../components/brand/Logo';
import { MenuButton, MenuLink } from '../components/layout/MenuItem';
import { Navbar, NavbarButton, NavbarLink } from '../components/layout/Navbar';
import { SidebarResizer } from '../components/layout/SidebarResizer';
import { useSidebar } from '../components/layout/useSidebar';
import { Alert } from '../components/ui/Alert';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ROUTES } from '../config/routes';
import { hasPermission } from '../features/auth/session/signed-in-user';
import { useCurrentUser } from '../features/auth/session/useCurrentUser';
import { useSignOut } from '../features/auth/session/useSignOut';
import { useTheme } from '../features/auth/session/useTheme';

/**
 * Frame for every signed-in page: the navbar on top and the menu on the left, whose width the user
 * can change. On phones the menu is a bar at the bottom. New sections go after Home.
 */
export function AppLayout() {
  const { signOut, isSigningOut } = useSignOut();
  const [isConfirming, setIsConfirming] = useState(false);
  const sidebar = useSidebar();
  const { user, hasFailed } = useCurrentUser();
  const { theme, toggleTheme, hasSaveFailed } = useTheme(user);
  const pageTitle = usePageTitle();
  const homeLink = (
    <Link to={ROUTES.home} aria-label="NEXTWAY home" className="flex rounded">
      <Logo />
    </Link>
  );

  return (
    <div
      style={{ '--sidebar-width': `${sidebar.width}px` } as CSSProperties}
      className="min-h-dvh md:grid md:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]"
    >
      <aside
        data-collapsed={sidebar.isCollapsed || undefined}
        className="on-ink group/sidebar md:sticky md:top-0 md:z-20 md:h-dvh"
      >
        <div className="md:flex md:h-full md:flex-col md:overflow-x-hidden md:overflow-y-auto md:bg-frame md:px-4 md:pt-4.5 md:pb-6">
          <div className="hidden px-3 md:flex">{homeLink}</div>
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-20 flex gap-1 bg-frame px-3 py-2 md:static md:mt-8 md:flex-1 md:flex-col md:p-0"
          >
            <MenuLink to={ROUTES.home} label="Home" icon="home" end />
            {hasPermission(user, 'users:read') && (
              <MenuLink to={ROUTES.users} label="Users" icon="users" />
            )}
            {hasPermission(user, 'merchants:read') && (
              <MenuLink to={ROUTES.merchants} label="Merchants" icon="store" />
            )}
            <div className="contents md:mt-auto md:flex md:flex-col md:gap-1 md:border-t md:border-ink-line md:pt-4">
              {/* Phones have Notifications and Sign out in the navbar instead. */}
              <div className="hidden md:contents">
                <MenuLink to={ROUTES.notifications} label="Notifications" icon="bell" />
              </div>
              <MenuLink to={ROUTES.settings} label="Settings" icon="settings" />
              <div className="hidden md:contents">
                <MenuButton
                  label="Sign out"
                  icon="signOut"
                  aria-haspopup="dialog"
                  onClick={() => setIsConfirming(true)}
                />
              </div>
            </div>
          </nav>
        </div>
        <SidebarResizer sidebar={sidebar} />
      </aside>
      <div className="min-w-0">
        <Navbar
          title={pageTitle}
          logo={homeLink}
          isMenuCollapsed={sidebar.isCollapsed}
          onToggleMenu={sidebar.toggle}
        >
          {hasFailed && <span className="truncate">Refresh to see your name</span>}
          {user && (
            <>
              <NavbarButton
                label={theme === 'DARK' ? 'Use light mode' : 'Use dark mode'}
                icon={theme === 'DARK' ? 'sun' : 'moon'}
                onClick={() => void toggleTheme()}
              />
              <span className="truncate">
                {user.firstName}
                {/* Phones have room for the first name only. */}
                <span className="hidden md:inline">{` ${user.lastName}`}</span>
              </span>
            </>
          )}
          <div className="-mr-2.5 flex md:hidden">
            <NavbarLink to={ROUTES.notifications} label="Notifications" icon="bell" />
            <NavbarButton
              label="Sign out"
              icon="signOut"
              aria-haspopup="dialog"
              onClick={() => setIsConfirming(true)}
            />
          </div>
        </Navbar>
        <main className="px-6 pt-6 pb-28 md:px-8 md:py-8">
          {hasSaveFailed && (
            <div className="mb-6">
              <Alert tone="error">Your light or dark mode could not be saved. Please try again.</Alert>
            </div>
          )}
          <Outlet context={user} />
        </main>
      </div>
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

/** The `title` in the `handle` of the current route, set in router.tsx. */
function usePageTitle(): string {
  const handle = useMatches().at(-1)?.handle;
  return typeof handle === 'object' &&
    handle !== null &&
    'title' in handle &&
    typeof handle.title === 'string'
    ? handle.title
    : '';
}
