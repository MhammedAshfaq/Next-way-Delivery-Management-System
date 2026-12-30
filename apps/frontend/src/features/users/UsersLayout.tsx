import { Outlet } from 'react-router';
import { PageTabs } from '../../components/layout/PageTabs';
import { ButtonLink } from '../../components/ui/Button';
import { ROUTES } from '../../config/routes';
import { useReturnState } from '../../hooks/useReturnPath';
import { useSignedInUser } from '../auth/session/signed-in-user';
import { canCreateFromRole, canCreateSubAdmins } from './access';

const TABS = [
  // `end`, because the admins address starts with this one.
  { to: ROUTES.users, label: 'Users', end: true },
  { to: ROUTES.admins, label: 'Admins' },
];

/** Tabs shared by the two lists. Each page names the browser tab. */
export function UsersLayout() {
  const me = useSignedInUser();
  const returnState = useReturnState();
  return (
    <>
      {/* Hidden, because the navbar and the tabs already say it. */}
      <h1 className="sr-only">Users</h1>
      <PageTabs
        label="Users"
        tabs={TABS}
        action={
          (canCreateFromRole(me) || canCreateSubAdmins(me)) && (
            <ButtonLink to={ROUTES.createUser} state={returnState}>
              Create user
            </ButtonLink>
          )
        }
      />
      <div className="mt-5">
        <Outlet context={me} />
      </div>
    </>
  );
}
