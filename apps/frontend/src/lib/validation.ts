import { type Country, findCountryByPhoneCode } from '../config/countries';

// These limits mirror the backend's auth.constants.ts and DTOs, which stay authoritative.
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 320;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function maxLengthError(value: string, max: number): string | undefined {
  return value.length > max ? `Use ${max} characters or fewer` : undefined;
}

/** An error for an empty required field, or for one that is too long. */
export function requiredError(
  value: string,
  emptyMessage: string,
  max: number,
): string | undefined {
  return value.trim() ? maxLengthError(value, max) : emptyMessage;
}

/** `050 123-4567` becomes `501234567`: the leading 0 is only dialled inside the country. */
export function normalizePhoneNumber(number: string): string {
  return number.replace(/[\s()-]/g, '').replace(/^0/, '');
}

/** Each country has its own number of digits. */
export function mobileNumberError(countryCode: string, number: string): string | undefined {
  const country = findCountryByPhoneCode(countryCode);
  return isMobileNumber(country, number)
    ? undefined
    : `Enter ${country.mobileDigits} digits for ${country.name}, without ${country.phoneCode}`;
}

/** Like `mobileNumberError`, but a landline is accepted too. */
export function phoneNumberError(countryCode: string, number: string): string | undefined {
  const country = findCountryByPhoneCode(countryCode);
  const { landline } = country;
  if (!landline) {
    return mobileNumberError(countryCode, number);
  }
  return isMobileNumber(country, number) || landline.pattern.test(normalizePhoneNumber(number))
    ? undefined
    : `Enter ${country.mobileDigits} digits for a mobile or ${landline.digits} for a landline, without ${country.phoneCode}`;
}

function isMobileNumber({ mobileDigits }: Country, number: string): boolean {
  const digits = normalizePhoneNumber(number);
  return /^[0-9]+$/.test(digits) && digits.length === mobileDigits;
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
