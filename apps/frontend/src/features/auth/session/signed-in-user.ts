import { useOutletContext } from 'react-router';
import type { CurrentUser } from '../api/auth.api';

/** The signed-in user, which AppLayout passes to its pages. Null until it has loaded. */
export function useSignedInUser(): CurrentUser | null {
  return useOutletContext<CurrentUser | null>();
}

/** Only for deciding what to show. The API refuses what the user may not do. */
export function hasPermission(user: CurrentUser | null, name: string): boolean {
  return user !== null && (user.permissions.includes(name) || isSuperAdmin(user));
}

/** Only the super-admin role holds every permission. */
export function isSuperAdmin(user: CurrentUser | null): boolean {
  return user !== null && user.permissions.includes('*');
}
