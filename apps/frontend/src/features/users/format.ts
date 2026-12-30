import type { User } from './api/users.api';

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function fullName({ firstName, lastName }: Pick<User, 'firstName' | 'lastName'>): string {
  return `${firstName} ${lastName}`;
}

export function roleNames({ roles }: User): string {
  return roles.map(({ name }) => name).join(', ') || 'No role';
}

export function formatDate(date: string): string {
  return DATE_FORMAT.format(new Date(date));
}

/** Turns `users:read` and `users:assign-role` into `Users: read, assign role`. */
export function groupPermissions(names: string[]): { area: string; actions: string }[] {
  const groups = new Map<string, string[]>();
  for (const name of names) {
    const [area = '', action = ''] = name.split(':');
    groups.set(area, [...(groups.get(area) ?? []), action.replaceAll('-', ' ')]);
  }
  return [...groups].map(([area, actions]) => ({
    area: area.charAt(0).toUpperCase() + area.slice(1).replaceAll('-', ' '),
    actions: actions.join(', '),
  }));
}
