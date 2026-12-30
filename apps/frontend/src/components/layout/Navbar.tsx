import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { Icon, type IconName } from '../ui/Icon';

interface NavbarProps {
  /** The current page's name. Phones show the logo in its place. */
  title: string;
  logo: ReactNode;
  isMenuCollapsed: boolean;
  onToggleMenu: () => void;
  /** Shown in the right corner, such as the user's name. */
  children?: ReactNode;
}

/** The bar at the top of every signed-in page. */
export function Navbar({ title, logo, isMenuCollapsed, onToggleMenu, children }: NavbarProps) {
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-3 bg-frame px-6 text-on-ink md:border-b md:border-line md:bg-surface md:text-ink">
      <div className="on-ink flex md:hidden">{logo}</div>
      <div className="hidden md:block">
        <NavbarButton
          label={isMenuCollapsed ? 'Show the full menu' : 'Show icons only'}
          icon="sidebar"
          onClick={onToggleMenu}
        />
      </div>
      <p className="hidden shrink-0 font-semibold md:block">{title}</p>
      <div className="ml-auto flex min-w-0 items-center gap-2 text-sm font-semibold">{children}</div>
    </header>
  );
}

const BUTTON =
  'flex size-10 shrink-0 items-center justify-center rounded-md text-on-ink-muted transition-colors hover:bg-ink-raised hover:text-on-ink aria-[current=page]:text-signal md:text-muted md:hover:bg-canvas md:hover:text-ink';

interface NavbarButtonProps {
  label: string;
  icon: IconName;
  onClick: () => void;
  'aria-haspopup'?: 'dialog';
}

export function NavbarButton({ label, icon, onClick, ...props }: NavbarButtonProps) {
  return (
    <button
      {...props}
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={BUTTON}
    >
      <Icon name={icon} />
    </button>
  );
}

export function NavbarLink({ to, label, icon }: { to: string; label: string; icon: IconName }) {
  return (
    <NavLink to={to} aria-label={label} title={label} className={BUTTON}>
      <Icon name={icon} />
    </NavLink>
  );
}
