import { ROUTES } from '../../../config/routes';

/** Router state that remembers the page to open after signing in. It never comes from the URL. */
export interface ReturnState {
  returnTo: string;
}

export function readReturnPath(state: unknown): string {
  return typeof state === 'object' &&
    state !== null &&
    'returnTo' in state &&
    typeof state.returnTo === 'string'
    ? state.returnTo
    : ROUTES.home;
}
