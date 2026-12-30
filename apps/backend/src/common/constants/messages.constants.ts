/** Every message the API returns in the `message` field, grouped by module. */

export const SUCCESS_MESSAGES = {
  COMMON: {
    DEFAULT: 'Request successful',
  },
  HEALTH: {
    OK: 'The Service is Ok',
  },
  AUTH: {
    LOGIN: 'Login successful',
    TOKENS_REFRESHED: 'Tokens refreshed successfully',
    LOGOUT: 'Logged out successfully',
    CURRENT_USER: 'Current user retrieved successfully',
    CURRENT_USER_UPDATED: 'Current user updated successfully',
    PASSWORD_CHANGED: 'Password changed successfully. Please log in again.',
    // Stays generic so it does not reveal whether the account exists.
    PASSWORD_RESET_REQUESTED:
      'If the account is eligible, password reset instructions will be sent.',
    PASSWORD_RESET: 'Password reset successfully. Please log in again.',
  },
  PASSKEYS: {
    LOGIN_OPTIONS: 'Passkey login started',
    REGISTRATION_OPTIONS: 'Passkey registration started',
    REGISTERED: 'Passkey added successfully',
    LISTED: 'Passkeys retrieved successfully',
    REMOVED: 'Passkey removed successfully',
  },
  USERS: {
    CREATED: 'User created successfully',
    LISTED: 'Users retrieved successfully',
    RETRIEVED: 'User retrieved successfully',
    UPDATED: 'User updated successfully',
    DELETED: 'User deleted successfully',
    ROLES_UPDATED: 'User roles updated successfully',
    PERMISSIONS_UPDATED: 'User permissions updated successfully',
  },
  MERCHANTS: {
    CREATED: 'Merchant created successfully',
    LISTED: 'Merchants retrieved successfully',
    RETRIEVED: 'Merchant retrieved successfully',
    UPDATED: 'Merchant updated successfully',
    DELETED: 'Merchant deleted successfully',
  },
  RBAC: {
    ROLES_LISTED: 'Roles retrieved successfully',
    ROLE_CREATED: 'Role created successfully',
    ROLE_UPDATED: 'Role updated successfully',
    ROLE_PERMISSIONS_UPDATED: 'Role permissions updated successfully',
    PERMISSIONS_LISTED: 'Permissions retrieved successfully',
  },
} as const;

export const ERROR_MESSAGES = {
  COMMON: {
    INTERNAL_SERVER_ERROR: 'Internal server error',
    VALIDATION_FAILED: 'Validation failed',
    TOO_MANY_REQUESTS: 'Too many requests. Please try again later.',
  },
  AUTH: {
    // Used for every failed login except a locked account, so the cause is not revealed.
    INVALID_CREDENTIALS: 'Invalid username, email or password',
    ACCOUNT_LOCKED: (minutes: number) =>
      `Account locked after too many failed login attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
    INVALID_CURRENT_PASSWORD: 'Invalid current password',
    BEARER_TOKEN_REQUIRED: 'A bearer token is required',
    INVALID_ACCESS_TOKEN: 'A valid access token is required',
    INVALID_REFRESH_TOKEN: 'Invalid or expired refresh token',
    REFRESH_TOKEN_REUSED: 'Refresh token reuse detected; the session was revoked',
    INVALID_RESET_TOKEN: 'The password reset token is invalid or expired',
    RESET_EMAIL_NOT_CONFIGURED: 'Password reset email is not configured',
  },
  PASSKEYS: {
    // Used for every failed passkey login except a locked account, so the cause is not revealed.
    LOGIN_FAILED: 'This passkey could not be verified. Try again, or sign in with your password.',
    REGISTRATION_FAILED: 'The passkey could not be verified. Start again.',
    DUPLICATE: 'This passkey is already registered',
    NOT_FOUND: 'Passkey not found',
    // Returned in `error.details`, so it starts with the field name like the other details.
    NAME_BLANK: 'name must not be blank',
  },
  USERS: {
    NOT_FOUND: 'User not found',
    DUPLICATE: 'A user with the supplied unique field already exists',
    NO_FIELDS_TO_UPDATE: 'At least one field is required',
    OWN_STATUS_CHANGE: 'You cannot change your own status',
    OWN_DELETE: 'You cannot delete your own account',
    LAST_SUPER_ADMIN_DELETE: 'The last active super-admin cannot be deleted',
    LAST_SUPER_ADMIN_STATUS: 'The last active super-admin cannot be deactivated',
    LAST_SUPER_ADMIN_ROLE: 'The last active super-admin role cannot be removed',
    SUPER_ADMIN_PERMISSIONS: 'The permissions of a super-admin cannot be changed',
    PERMISSIONS_ONLY_FOR_SUB_ADMIN:
      'permissionNames is required for a sub-admin and cannot be used with other roles',
  },
  MERCHANTS: {
    NOT_FOUND: 'Merchant not found',
    NO_FIELDS_TO_UPDATE: 'At least one field is required',
    INVALID_TAX_NUMBER: (label = 'Tax number', format = 'a valid number') =>
      `${label} must be ${format}`,
  },
  RBAC: {
    INSUFFICIENT_PERMISSIONS: 'Insufficient permissions',
    SUB_ADMIN_ROLE_UNAVAILABLE: 'The Sub Admin role is missing or inactive',
    PERMISSIONS_NOT_ASSIGNABLE: 'One or more permissions do not exist, or you cannot give them',
    ROLE_NOT_FOUND: 'Role not found',
    ROLES_NOT_FOUND: 'One or more roles were not found',
    ROLE_DUPLICATE: 'A role with the supplied code already exists',
    ROLE_NO_FIELDS_TO_UPDATE: 'At least one role field is required',
    ROLE_INACTIVE: (code: string) => `Role ${code} is inactive`,
    ROLE_NOT_DELEGABLE: (code: string) => `You cannot delegate role ${code}`,
    SUPER_ADMIN_ROLE_MUST_STAY_ACTIVE: 'The protected super-admin role must remain active',
    SUPER_ADMIN_ROLE_PROTECTED: 'The protected super-admin role cannot be modified',
    SUPER_ADMIN_NOT_ASSIGNABLE: 'The super-admin role cannot be given to anyone else',
    FULL_ACCESS_NOT_GRANTABLE: 'Only the super-admin role can have the * permission',
    ADMIN_ROLE_NOT_ASSIGNABLE: 'Only a super-admin can assign an admin role',
    ADMIN_PERMISSIONS_NOT_DELEGABLE: 'Only a super-admin can change admin permissions',
    TARGET_IS_ADMIN: 'Only a super-admin can manage an admin user',
    PERMISSIONS_NOT_DELEGABLE: 'You cannot delegate permissions you do not hold',
    TARGET_HAS_GREATER_ACCESS: 'You cannot manage a user with greater access than yours',
    OWN_ACCESS_CHANGE: 'You cannot change your own roles or permissions',
  },
} as const;
