// These limits mirror the backend's auth.constants.ts and DTOs, which stay authoritative.
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 320;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function maxLengthError(value: string, max: number): string | undefined {
  return value.length > max ? `Use ${max} characters or fewer` : undefined;
}

export function emailError(email: string): string | undefined {
  const address = email.trim();
  if (!address) {
    return 'Enter an email address';
  }
  return EMAIL_PATTERN.test(address)
    ? maxLengthError(address, EMAIL_MAX_LENGTH)
    : 'Enter a valid email address, such as name@example.com';
}

export function newPasswordError(password: string): string | undefined {
  return password.length < PASSWORD_MIN_LENGTH
    ? `Use at least ${PASSWORD_MIN_LENGTH} characters`
    : maxLengthError(password, PASSWORD_MAX_LENGTH);
}
