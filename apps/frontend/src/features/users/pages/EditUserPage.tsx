import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useAppDispatch } from '../../../app/store';
import { LoadState } from '../../../components/ui/LoadState';
import { PageHeading } from '../../../components/ui/PageHeading';
import { RecordNotFound } from '../../../components/ui/RecordNotFound';
import { ROUTES } from '../../../config/routes';
import { useReturnPath } from '../../../hooks/useReturnPath';
import { normalizePhoneNumber } from '../../../lib/validation';
import { withAccessToken } from '../../auth/session/session.thunks';
import { useAuthorizedLoad } from '../../auth/session/useAuthorizedLoad';
import { SUB_ADMIN_ROLE_CODE } from '../access';
import { usersApi } from '../api/users.api';
import { UserForm } from '../components/UserForm';
import type { UserValues } from '../users.validation';

/** The API refuses changes from anyone who may not make them. */
export function EditUserPage() {
  const { id = '' } = useParams();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const openedFrom = useReturnPath();
  const { data, error, isNotFound, reload } = useAuthorizedLoad(
    useCallback(
      async (token: string, signal: AbortSignal) => {
        const user = await usersApi.get(id, token, signal);
        const isSubAdmin =
          user.roles.some(({ code }) => code === SUB_ADMIN_ROLE_CODE) &&
          !user.roles.some(({ isSuperAdmin }) => isSuperAdmin);
        const permissions = isSubAdmin
          ? await usersApi.listAssignablePermissions(token, signal)
          : [];
        return { user, isSubAdmin, permissions };
      },
      [id],
    ),
  );

  if (isNotFound) {
    return <RecordNotFound noun="user" listPath={ROUTES.users} />;
  }
  if (error || !data) {
    return (
      <>
        <PageHeading title="Edit user" />
        <div className="mt-6">
          <LoadState error={error} onRetry={reload} loadingLabel="Loading user…" />
        </div>
      </>
    );
  }

  const { user, isSubAdmin, permissions } = data;
  // Back to the list or the details page, whichever opened this form.
  const returnPath = openedFrom ?? (user.isAdmin ? ROUTES.admins : ROUTES.users);
  const held = permissions.map(({ name }) => name).filter((name) => user.permissions.includes(name));

  async function save(values: UserValues, permissionNames: string[]): Promise<void> {
    const profile = {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      mobileCountryCode: values.mobileCountryCode,
      mobileNumber: normalizePhoneNumber(values.mobileNumber),
      email: values.email.trim() || null,
      address: values.address.trim(),
    };
    await dispatch(withAccessToken((token) => usersApi.update(id, profile, token)));
    const isChanged =
      permissionNames.length !== held.length || !permissionNames.every((name) => held.includes(name));
    // Only when needed, because it signs the admin out.
    if (isSubAdmin && isChanged) {
      await dispatch(
        withAccessToken((token) => usersApi.replacePermissions(id, permissionNames, token)),
      );
    }
    await navigate(returnPath);
  }

  return (
    <div className="motion-safe:animate-enter">
      <PageHeading
        title="Edit user"
        description={`${user.employeeCode} · ${user.username}${
          isSubAdmin ? '. Changing permissions signs them out.' : ''
        }`}
      />
      <UserForm
        key={user.id}
        initialValues={{
          roleCode: isSubAdmin ? SUB_ADMIN_ROLE_CODE : '',
          firstName: user.firstName,
          lastName: user.lastName,
          username: user.username,
          password: '',
          mobileCountryCode: user.mobileCountryCode,
          mobileNumber: user.mobileNumber,
          email: user.email ?? '',
          address: user.address,
        }}
        permissions={permissions}
        initialPermissionNames={held}
        submitLabel="Save changes"
        submittingLabel="Saving…"
        cancelTo={returnPath}
        onSubmit={save}
      />
    </div>
  );
}
