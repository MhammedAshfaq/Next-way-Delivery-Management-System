import { NavLink, Outlet } from 'react-router';
import { ROUTES } from '../../config/routes';

const SECTIONS = [
  { to: ROUTES.passkeys, label: 'Passkeys' },
  { to: ROUTES.changePassword, label: 'Change password' },
];

/** Heading and section links shared by every settings page. Each page names the browser tab. */
export function SettingsLayout() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight text-ink">Settings</h1>
      <nav aria-label="Settings" className="mt-4 flex gap-6 border-b border-line">
        {SECTIONS.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `-mb-px flex min-h-11 items-center border-b-3 px-1 text-sm font-semibold transition-colors ${
                isActive ? 'border-signal text-ink' : 'border-transparent text-muted hover:text-ink'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-8">
        <Outlet />
      </div>
    </>
  );
}
