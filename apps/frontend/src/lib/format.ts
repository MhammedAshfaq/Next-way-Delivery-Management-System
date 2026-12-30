const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function formatDate(date: string): string {
  return DATE_FORMAT.format(new Date(date));
}

/** The country code and the number are stored apart and shown together: `+971 501234567`. */
export function formatPhone(countryCode: string, number: string): string {
  return `${countryCode} ${number}`;
}
