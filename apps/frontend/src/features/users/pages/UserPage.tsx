import { type ReactNode, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Alert } from '../../../components/ui/Alert';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { Icon } from '../../../components/ui/Icon';
import { LoadState } from '../../../components/ui/LoadState';
import { editUserPath, ROUTES } from '../../../config/routes';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useReturnState } from '../../../hooks/useReturnPath';
import { useSignedInUser } from '../../auth/session/signed-in-user';
import { useAuthorizedLoad } from '../../auth/session/useAuthorizedLoad';
import { canChange } from '../access';
import { type UserDetails, usersApi } from '../api/users.api';
import { StatusBadge } from '../components/StatusBadge';
import { UserNotFound } from '../components/UserNotFound';
import { useUserAction } from '../components/useUserAction';
import { formatDate, fullName, groupPermissions, roleNames } from '../format';

/** Everything about one user or admin. */
export function UserPage() {
  useDocumentTitle('User details');
  const { id = '' } = useParams();
  const { data, error, isNotFound, reload } = useAuthorizedLoad(
    useCallback((token: string, signal: AbortSignal) => usersApi.get(id, token, signal), [id]),
  );
  if (isNotFound) {
    return <UserNotFound />;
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
      <Link
        to={listPath}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <Icon name="back" />
        {user.isAdmin ? 'All admins' : 'All users'}
      </Link>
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
        <Section title="Details">
          <Row label="Username">{user.username}</Row>
          <Row label="Mobile">{user.mobileNumber}</Row>
          <Row label="Email">{user.email ?? '–'}</Row>
          <Row label="Address">{user.address}</Row>
          <Row label="Last sign-in">
            {user.lastLoginAt ? formatDate(user.lastLoginAt) : 'Never'}
          </Row>
          <Row label="Created">{formatDate(user.createdAt)}</Row>
        </Section>
        <Section title="Role and permissions">
          <Row label="Role">{roleNames(user)}</Row>
          {isSuperAdmin ? (
            <Row label="Permissions">Full access</Row>
          ) : user.permissions.length === 0 ? (
            <Row label="Permissions">None</Row>
          ) : (
            groupPermissions(user.permissions).map(({ area, actions }) => (
              <Row key={area} label={area}>
                {actions}
              </Row>
            ))
          )}
        </Section>
      </div>
      {action.dialog}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="font-bold text-ink">{title}</h2>
      <dl className="mt-2 divide-y divide-line text-sm">{children}</dl>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="wrap-anywhere text-body">{children}</dd>
    </div>
  );
}
