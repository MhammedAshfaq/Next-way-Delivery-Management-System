import type { FormErrors } from '../../hooks/useForm';

// These limits mirror the backend's auth.constants.ts and DTOs, which stay authoritative.
export const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 128;
const EMAIL_MAX_LENGTH = 320;
const PASSKEY_NAME_MAX_LENGTH = 60;
const RESET_TOKEN_MIN_LENGTH = 32;
const RESET_TOKEN_MAX_LENGTH = 128;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface LoginValues {
  /** A username or an email address. */
  username: string;
  password: string;
}

export interface ForgotPasswordValues {
  email: string;
}

export interface NewPasswordValues {
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordValues extends NewPasswordValues {
  currentPassword: string;
}

export interface AddPasskeyValues {
  name: string;
  currentPassword: string;
}

export function validateLogin({ username, password }: LoginValues): FormErrors<LoginValues> {
  return {
    username: !username.trim()
      ? 'Enter your username or email'
      : maxLengthError(username, EMAIL_MAX_LENGTH),
    password: validateExistingPassword(password, 'Enter your password'),
  };
}

export function validateForgotPassword({
  email,
}: ForgotPasswordValues): FormErrors<ForgotPasswordValues> {
  const address = email.trim();
  if (!address) {
    return { email: 'Enter your email address' };
  }
  return {
    email: EMAIL_PATTERN.test(address)
      ? maxLengthError(address, EMAIL_MAX_LENGTH)
      : 'Enter a valid email address, such as name@example.com',
  };
}

export function validateNewPassword({
  newPassword,
  confirmPassword,
}: NewPasswordValues): FormErrors<NewPasswordValues> {
  return {
    newPassword:
      newPassword.length < PASSWORD_MIN_LENGTH
        ? `Use at least ${PASSWORD_MIN_LENGTH} characters`
        : maxLengthError(newPassword, PASSWORD_MAX_LENGTH),
    confirmPassword: !confirmPassword
      ? 'Enter the new password again'
      : confirmPassword !== newPassword
        ? 'The passwords do not match'
        : undefined,
  };
}

export function validateChangePassword(
  values: ChangePasswordValues,
): FormErrors<ChangePasswordValues> {
  const errors = validateNewPassword(values);
  return {
    ...errors,
    currentPassword: validateExistingPassword(
      values.currentPassword,
      'Enter your current password',
    ),
    newPassword:
      errors.newPassword ??
      (values.newPassword === values.currentPassword
        ? 'Choose a password that is different from your current one'
        : undefined),
  };
}

export function validateAddPasskey({
  name,
  currentPassword,
}: AddPasskeyValues): FormErrors<AddPasskeyValues> {
  return {
    name: !name.trim()
      ? 'Enter a name so you can recognize this passkey'
      : maxLengthError(name, PASSKEY_NAME_MAX_LENGTH),
    currentPassword: validateExistingPassword(currentPassword, 'Enter your current password'),
  };
}

export function isResetTokenWellFormed(token: string): boolean {
  return token.length >= RESET_TOKEN_MIN_LENGTH && token.length <= RESET_TOKEN_MAX_LENGTH;
}

function validateExistingPassword(password: string, emptyMessage: string): string | undefined {
  return password ? maxLengthError(password, PASSWORD_MAX_LENGTH) : emptyMessage;
}

function maxLengthError(value: string, max: number): string | undefined {
  return value.length > max ? `Use ${max} characters or fewer` : undefined;
}
