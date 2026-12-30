import { useLocation } from 'react-router';

/** State for a link to a form, so the form can return here: `<Link to={form} state={...}>`. */
export function useReturnState(): { from: string } {
  const { pathname, search } = useLocation();
  return { from: `${pathname}${search}` };
}

/** Where a form goes when it is finished or cancelled, or null when it was opened directly. */
export function useReturnPath(): string | null {
  const state: unknown = useLocation().state;
  return typeof state === 'object' &&
    state !== null &&
    'from' in state &&
    typeof state.from === 'string'
    ? state.from
    : null;
}
