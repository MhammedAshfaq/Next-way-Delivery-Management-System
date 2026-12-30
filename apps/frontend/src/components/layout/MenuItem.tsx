import type { ButtonHTMLAttributes } from 'react';
import { NavLink } from 'react-router';
import { Icon, type IconName } from '../ui/Icon';

/** Icon above the label in the phone's bottom bar, beside it in the left menu. */
const BASE =
  'relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md px-3 text-xs ' +
  'font-semibold transition-colors ' +
  'md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:text-sm';

const IDLE = 'text-on-ink-muted hover:bg-ink-raised/60 hover:text-on-ink';

interface MenuLinkProps {
  to: string;
  label: string;
  icon: IconName;
  /** Marks the link as current only on this exact page, not on the pages below it. */
  end?: boolean;
}

export function MenuLink({ to, label, icon, end }: MenuLinkProps) {
  return (
    <NavLink
      to={to}
      end={end}
      title={label}
      className={({ isActive }) => `${BASE} ${isActive ? 'bg-ink-raised text-on-ink' : IDLE}`}
    >
      {({ isActive }) => (
        <>
          <Icon name={icon} className={isActive ? 'text-signal' : ''} />
          <MenuLabel>{label}</MenuLabel>
        </>
      )}
    </NavLink>
  );
}

interface MenuButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'className' | 'type'
> {
  label: string;
  icon: IconName;
}

/** A menu entry that does something instead of opening a page. */
export function MenuButton({ label, icon, ...props }: MenuButtonProps) {
  return (
    <button
      {...props}
      type="button"
      title={label}
      className={`${BASE} ${IDLE} disabled:opacity-70`}
    >
      <Icon name={icon} />
      <MenuLabel>{label}</MenuLabel>
    </button>
  );
}

/** When the left menu shows icons only, screen readers still get the label. */
function MenuLabel({ children }: { children: string }) {
  return (
    <span className="max-w-full truncate md:group-data-collapsed/sidebar:sr-only">{children}</span>
  );
}
