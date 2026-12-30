import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { useAppDispatch } from '../../../app/store';
import { Alert } from '../../../components/ui/Alert';
import { LoadState } from '../../../components/ui/LoadState';
import { PageHeading } from '../../../components/ui/PageHeading';
import { DEFAULT_COUNTRY } from '../../../config/countries';
import { ROUTES } from '../../../config/routes';
import { useReturnPath } from '../../../hooks/useReturnPath';
import { normalizePhoneNumber } from '../../../lib/validation';
import type { CurrentUser } from '../../auth/api/auth.api';
import { withAccessToken } from '../../auth/session/session.thunks';
import { useSignedInUser } from '../../auth/session/signed-in-user';
import { useAuthorizedLoad } from '../../auth/session/useAuthorizedLoad';
import {
  canCreateFromRole,
  canCreateSubAdmins,
  creatableRoles,
  SUB_ADMIN_ROLE_CODE,
} from '../access';
import { usersApi } from '../api/users.api';
import { UserForm } from '../components/UserForm';
import type { UserValues } from '../users.validation';

const EMPTY: UserValues = {
  roleCode: '',
  firstName: '',
  lastName: '',
  username: '',
  password: '',
  mobileCountryCode: DEFAULT_COUNTRY.phoneCode,
  mobileNumber: '',
  email: '',
  address: '',
};

export function CreateUserPage() {
  const me = useSignedInUser();
  return (
    <div className="motion-safe:animate-enter">
      <PageHeading
        title="Create user"
        description="They sign in with this username and password. Share them privately."
      />
      {/* The choices depend on what the signed-in user may do. */}
      {me && <CreateUser me={me} />}
    </div>
  );
}

function CreateUser({ me }: { me: CurrentUser }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const returnPath = useReturnPath();
  const loadsRoles = canCreateFromRole(me);
  const loadsPermissions = canCreateSubAdmins(me);
  const { data, error, reload } = useAuthorizedLoad(
    useCallback(
      async (token: string, signal: AbortSignal) => {
        const [roles, permissions] = await Promise.all([
          loadsRoles ? usersApi.listRoles(token, signal) : [],
          loadsPermissions ? usersApi.listAssignablePermissions(token, signal) : [],
        ]);
        return { roles, permissions };
      },
      [loadsRoles, loadsPermissions],
    ),
  );

  if (error || !data) {
    return (
      <div className="mt-6">
        <LoadState error={error} onRetry={reload} loadingLabel="Loading roles…" />
      </div>
    );
  }

  const { roles, permissions } = data;
  const choices = creatableRoles(me, roles);
  if (choices.length === 0) {
    return (
      <div className="mt-6">
        <Alert tone="error">You can’t create users. Ask a super admin for access.</Alert>
      </div>
    );
  }

  async function create(values: UserValues, permissionNames: string[]): Promise<void> {
    const isSubAdmin = values.roleCode === SUB_ADMIN_ROLE_CODE;
    const body = {
      role: values.roleCode,
      ...(isSubAdmin && { permissionNames }),
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      username: values.username.trim(),
      password: values.password,
      mobileCountryCode: values.mobileCountryCode,
      mobileNumber: normalizePhoneNumber(values.mobileNumber),
      email: values.email.trim(),
      address: values.address.trim(),
    };
    await dispatch(withAccessToken((token) => usersApi.create(body, token)));
    // The tab where the new user appears.
    const role = roles.find(({ code }) => code === values.roleCode);
    await navigate(isSubAdmin || role?.isAdmin ? ROUTES.admins : ROUTES.users);
  }

  return (
    <UserForm
      initialValues={EMPTY}
      roles={choices}
      permissions={permissions}
      initialPermissionNames={permissions
        .filter(({ isDefault }) => isDefault)
        .map(({ name }) => name)}
      submitLabel="Create user"
      submittingLabel="Creating…"
      cancelTo={returnPath ?? ROUTES.users}
      onSubmit={create}
    />
  );
}
