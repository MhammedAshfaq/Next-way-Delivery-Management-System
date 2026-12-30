import type { FormErrors } from '../../hooks/useForm';
import { emailError, maxLengthError, newPasswordError } from '../../lib/validation';

export interface UserValues {
  roleCode: string;
  firstName: string;
  lastName: string;
  username: string;
  password: string;
  mobileNumber: string;
  email: string;
  address: string;
}

// These rules mirror the backend's CreateUserDto, which stays authoritative.
const NAME_MAX_LENGTH = 100;
const ADDRESS_MAX_LENGTH = 2000;
const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,64}$/;
const MOBILE_NUMBER_PATTERN = /^\+?[0-9][0-9\s()-]{6,30}$/;

export function validateNewUser(values: UserValues): FormErrors<UserValues> {
  return {
    ...validateProfile(values),
    roleCode: values.roleCode ? undefined : 'Choose a role type',
    username: USERNAME_PATTERN.test(values.username.trim())
      ? undefined
      : 'Use 3 to 64 letters, numbers, dots, dashes, or underscores',
    password: newPasswordError(values.password),
    email: emailError(values.email),
  };
}

/** The role, username, and password cannot be changed here. Some older accounts have no email. */
export function validateUserChanges(values: UserValues): FormErrors<UserValues> {
  return {
    ...validateProfile(values),
    email: values.email.trim() ? emailError(values.email) : undefined,
  };
}

function validateProfile(values: UserValues): FormErrors<UserValues> {
  return {
    firstName: requiredError(values.firstName, 'Enter a first name', NAME_MAX_LENGTH),
    lastName: requiredError(values.lastName, 'Enter a last name', NAME_MAX_LENGTH),
    mobileNumber: MOBILE_NUMBER_PATTERN.test(values.mobileNumber.trim())
      ? undefined
      : 'Enter a mobile number, such as +971 50 123 4567',
    address: requiredError(values.address, 'Enter an address', ADDRESS_MAX_LENGTH),
  };
}

function requiredError(value: string, emptyMessage: string, max: number): string | undefined {
  return value.trim() ? maxLengthError(value, max) : emptyMessage;
}
