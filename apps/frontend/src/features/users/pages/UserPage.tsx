import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Alert } from '../../../components/ui/Alert';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { BackLink, DetailsRow, DetailsSection } from '../../../components/ui/Details';
import { LoadState } from '../../../components/ui/LoadState';
import { RecordNotFound } from '../../../components/ui/RecordNotFound';
import { editUserPath, ROUTES } from '../../../config/routes';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useReturnState } from '../../../hooks/useReturnPath';
import { formatDate, formatPhone } from '../../../lib/format';
import { useSignedInUser } from '../../auth/session/signed-in-user';
import { useAuthorizedLoad } from '../../auth/session/useAuthorizedLoad';
import { canChange } from '../access';
import { type UserDetails, usersApi } from '../api/users.api';
import { StatusBadge } from '../components/StatusBadge';
import { useUserAction } from '../components/useUserAction';
import { fullName, groupPermissions, roleNames } from '../format';

/** Everything about one user or admin. */
export function UserPage() {
  useDocumentTitle('User details');
  const { id = '' } = useParams();
  const { data, error, isNotFound, reload } = useAuthorizedLoad(
    useCallback((token: string, signal: AbortSignal) => usersApi.get(id, token, signal), [id]),
  );
  if (isNotFound) {
    return <RecordNotFound noun="user" listPath={ROUTES.users} />;
  }
  return error || !data ? (
    <LoadState error={error} onRetry={reload} loadingLabel="Loading user…" />
  ) : (
    <Details key={data.id} user={data} onChanged={reload} />
  );
}

function Details({ user, onChanged }: { user: UserDetails; onChanged: () => void }) {
  const me = useSignedInUser();
  const navigate = useNavigate();
  const returnState = useReturnState();
  const listPath = user.isAdmin ? ROUTES.admins : ROUTES.users;
  const action = useUserAction({
    onDone: (done) => {
      if (done === 'delete') {
        void navigate(listPath);
      } else {
        onChanged();
      }
    },
  });
  const isActive = user.status === 'ACTIVE';
  const isSuperAdmin = user.roles.some((role) => role.isSuperAdmin);

  return (
    <div className="space-y-5 motion-safe:animate-enter">
      <BackLink to={listPath}>{user.isAdmin ? 'All admins' : 'All users'}</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold wrap-anywhere text-ink">{fullName(user)}</h1>
            <StatusBadge status={user.status} />
          </div>
          <p className="mt-1 text-muted">{`${user.employeeCode} · ${roleNames(user)}`}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {canChange(me, 'users:update', user.isAdmin) && (
            <>
              <ButtonLink to={editUserPath(user.id)} state={returnState} variant="secondary">
                Edit
              </ButtonLink>
              <Button
                variant="secondary"
                disabled={action.isBusy}
                onClick={() => action.start(isActive ? 'deactivate' : 'activate', user)}
              >
                {isActive ? 'Deactivate' : 'Activate'}
              </Button>
            </>
          )}
          {canChange(me, 'users:delete', user.isAdmin) && (
            <Button
              variant="secondary"
              disabled={action.isBusy}
              onClick={() => action.start('delete', user)}
            >
              Delete
            </Button>
          )}
        </div>
      </div>
      {action.error && <Alert tone="error">{action.error}</Alert>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <DetailsSection title="Details">
          <DetailsRow label="Username">{user.username}</DetailsRow>
          <DetailsRow label="Mobile">{formatPhone(user.mobileCountryCode, user.mobileNumber)}</DetailsRow>
          <DetailsRow label="Email">{user.email ?? '–'}</DetailsRow>
          <DetailsRow label="Address">{user.address}</DetailsRow>
          <DetailsRow label="Last sign-in">
            {user.lastLoginAt ? formatDate(user.lastLoginAt) : 'Never'}
          </DetailsRow>
          <DetailsRow label="Created">{formatDate(user.createdAt)}</DetailsRow>
        </DetailsSection>
        <DetailsSection title="Role and permissions">
          <DetailsRow label="Role">{roleNames(user)}</DetailsRow>
          {isSuperAdmin ? (
            <DetailsRow label="Permissions">Full access</DetailsRow>
          ) : user.permissions.length === 0 ? (
            <DetailsRow label="Permissions">None</DetailsRow>
          ) : (
            groupPermissions(user.permissions).map(({ area, actions }) => (
              <DetailsRow key={area} label={area}>
                {actions}
              </DetailsRow>
            ))
          )}
        </DetailsSection>
      </div>
      {action.dialog}
    </div>
  );
}
