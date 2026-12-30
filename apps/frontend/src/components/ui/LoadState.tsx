import { Alert } from './Alert';
import { Button } from './Button';
import { Spinner } from './Spinner';

interface LoadStateProps {
  error: string | null;
  onRetry: () => void;
  /** Such as "Loading admins…". */
  loadingLabel: string;
}

/** What a page shows in place of its data: loading, or an error with a way to try again. */
export function LoadState({ error, onRetry, loadingLabel }: LoadStateProps) {
  return error ? (
    <div className="space-y-4">
      <Alert tone="error">{error}</Alert>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  ) : (
    <p role="status" className="flex items-center gap-3 text-muted">
      <Spinner />
      {loadingLabel}
    </p>
  );
}
