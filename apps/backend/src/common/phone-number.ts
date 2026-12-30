/** A number without its country code, after `normalizePhoneNumber`. */
export const PHONE_NUMBER_PATTERN = /^[0-9]{4,14}$/;

/** `050 123-4567` becomes `501234567`: the leading 0 is only dialled inside the country. */
export function normalizePhoneNumber(phoneNumber: string): string {
  return phoneNumber.replace(/[\s()-]/g, '').replace(/^0/, '');
}
