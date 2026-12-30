export const ROUTES = {
  home: '/',
  login: '/login',
  forgotPassword: '/forgot-password',
  // The backend's PASSWORD_RESET_URL must point here.
  resetPassword: '/reset-password',
  settings: '/settings',
  passkeys: '/settings/passkeys',
  changePassword: '/settings/change-password',
} as const;
