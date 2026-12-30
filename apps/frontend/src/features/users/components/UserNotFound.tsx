import { ButtonLink } from '../../../components/ui/Button';
import { ROUTES } from '../../../config/routes';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

/** For addresses such as `/users/report`, which the router reads as a user's id. */
export function UserNotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <h1 className="text-2xl font-bold text-balance text-ink">No page at this address</h1>
      <p className="mt-3 max-w-md text-pretty text-muted">
        The address may be mistyped, or the user was deleted.
      </p>
      <div className="mt-8">
        <ButtonLink to={ROUTES.users}>Go to users</ButtonLink>
      </div>
    </div>
  );
}
