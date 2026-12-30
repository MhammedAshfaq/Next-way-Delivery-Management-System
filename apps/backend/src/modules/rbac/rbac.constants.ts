/** `resource:action`, or `*` for every permission. */
export const PERMISSION_NAME_PATTERN = /^(\*|[a-z][a-z0-9_-]*:[a-z][a-z0-9_*-]*)$/;

export const ROLE_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;

/** Holding any of these makes a user an admin, whom only a super-admin may manage. */
export function isAdminPermission(name: string): boolean {
  return name === '*' || name.startsWith('users:') || name.startsWith('roles:');
}
