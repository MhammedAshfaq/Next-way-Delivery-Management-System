import type { ReactNode } from 'react';
import { NavLink } from 'react-router';

interface PageTabsProps {
  /** Names the links for screen readers. */
  label: string;
  tabs: { to: string; label: string; end?: boolean }[];
  /** A button at the right end of the row, such as "Create user". */
  action?: ReactNode;
}

/** A row of links between pages that share a heading. `end` works as it does on MenuLink. */
export function PageTabs({ label, tabs, action }: PageTabsProps) {
  return (
    <div className="flex min-h-14 items-end justify-between gap-4 border-b border-line">
      <nav aria-label={label} className="flex gap-6">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `-mb-px flex min-h-11 items-center border-b-3 px-1 text-sm font-semibold transition-colors ${
                isActive ? 'border-signal text-ink' : 'border-transparent text-muted hover:text-ink'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      {action && <div className="shrink-0 self-start">{action}</div>}
    </div>
  );
}
