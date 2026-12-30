export const ROUTES = {
  home: '/',
  login: '/login',
  forgotPassword: '/forgot-password',
  // The backend's PASSWORD_RESET_URL must point here.
  resetPassword: '/reset-password',
  users: '/users',
  admins: '/users/admins',
  createUser: '/users/new',
  /** Use `userPath` and `editUserPath` for links. Admins have the same pages. */
  user: '/users/:id',
  editUser: '/users/:id/edit',
  notifications: '/notifications',
  settings: '/settings',
  passkeys: '/settings/passkeys',
  changePassword: '/settings/change-password',
} as const;

export function userPath(id: string): string {
  return ROUTES.user.replace(':id', encodeURIComponent(id));
}

export function editUserPath(id: string): string {
  return ROUTES.editUser.replace(':id', encodeURIComponent(id));
}
