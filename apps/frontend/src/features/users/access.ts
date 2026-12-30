import type { CurrentUser } from '../auth/api/auth.api';
import { hasPermission, isSuperAdmin } from '../auth/session/signed-in-user';
import type { Role } from './api/users.api';

// Only for deciding what to show. The API applies the same rules itself.

export const SUB_ADMIN_ROLE_CODE = 'SUB_ADMIN';

/** Whether the signed-in user may edit or delete this kind of user. */
export function canChange(
  me: CurrentUser | null,
  permission: 'users:update' | 'users:delete',
  isAdmin: boolean,
): boolean {
  return isAdmin ? isSuperAdmin(me) : hasPermission(me, permission);
}

export function canCreateSubAdmins(me: CurrentUser | null): boolean {
  return hasPermission(me, 'users:create') && hasPermission(me, 'admins:create');
}

/** Everyone else gets their access from a role, so the roles must be readable too. */
export function canCreateFromRole(me: CurrentUser | null): boolean {
  return ['users:create', 'users:assign-role', 'roles:read'].every((name) =>
    hasPermission(me, name),
  );
}

/** The roles the signed-in user may give a new user. Nobody can create another super-admin. */
export function creatableRoles(me: CurrentUser, roles: Role[]): { code: string; name: string }[] {
  const fromRole = roles.filter(
    (role) =>
      !role.isSuperAdmin &&
      role.code !== SUB_ADMIN_ROLE_CODE &&
      (isSuperAdmin(me) ||
        (!role.isAdmin && role.permissions.every((name) => hasPermission(me, name)))),
  );
  const subAdmin = canCreateSubAdmins(me) ? [{ code: SUB_ADMIN_ROLE_CODE, name: 'Sub Admin' }] : [];
  return [...fromRole, ...subAdmin];
}
