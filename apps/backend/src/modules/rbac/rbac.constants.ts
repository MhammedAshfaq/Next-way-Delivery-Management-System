/** `resource:action`, or `*` for every permission. */
export const PERMISSION_NAME_PATTERN = /^(\*|[a-z][a-z0-9_-]*:[a-z][a-z0-9_*-]*)$/;

export const ROLE_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;

export const SUB_ADMIN_ROLE_CODE = 'SUB_ADMIN';

/** Lets a sub-admin create other sub-admins. Only super-admins can give it to someone. */
export const CREATE_ADMINS_PERMISSION = 'admins:create';

export const ADMIN_PERMISSION_PREFIXES = ['users:', 'roles:', 'admins:', 'account:'];

/** Holding any of these makes a user an admin, whom only a super-admin may manage. */
export function isAdminPermission(name: string): boolean {
  return name === '*' || ADMIN_PERMISSION_PREFIXES.some((prefix) => name.startsWith(prefix));
}
