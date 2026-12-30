import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ButtonLink } from './Button';

interface RecordNotFoundProps {
  /** Such as "user". */
  noun: string;
  listPath: string;
}

/** For addresses such as `/users/report`, which the router reads as a user's id. */
export function RecordNotFound({ noun, listPath }: RecordNotFoundProps) {
  useDocumentTitle('Page not found');
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <h1 className="text-2xl font-bold text-balance text-ink">No page at this address</h1>
      <p className="mt-3 max-w-md text-pretty text-muted">
        {`The address may be mistyped, or the ${noun} was deleted.`}
      </p>
      <div className="mt-8">
        <ButtonLink to={listPath}>{`Go to ${noun}s`}</ButtonLink>
      </div>
    </div>
  );
}
