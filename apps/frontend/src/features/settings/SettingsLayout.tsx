import { Outlet } from 'react-router';
import { PageTabs } from '../../components/layout/PageTabs';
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
      <PageTabs label="Settings" tabs={SECTIONS} />
      {/* Forms are easier to fill in when they do not stretch across a wide screen. */}
      <div className="mt-8 max-w-300">
        <Outlet />
      </div>
    </>
  );
}
