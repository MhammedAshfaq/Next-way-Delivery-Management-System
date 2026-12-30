import { useState } from 'react';
import { useAppDispatch } from '../../../app/store';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { ApiError, getErrorMessage } from '../../../lib/api-client';
import { type Passkey, passkeysApi } from '../api/passkeys.api';
import { withAccessToken } from '../session/session.thunks';

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

interface PasskeyItemProps {
  passkey: Passkey;
  onRemoved: (passkey: Passkey) => void;
}

/** One passkey in the list. Removing it asks for confirmation in place. */
export function PasskeyItem({ passkey, onRemoved }: PasskeyItemProps) {
  const dispatch = useAppDispatch();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove(): Promise<void> {
    setError(null);
    setIsRemoving(true);
    try {
      await dispatch(withAccessToken((token) => passkeysApi.remove(passkey.id, token)));
      onRemoved(passkey);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 404) {
        // Already removed, for example in another tab.
        onRemoved(passkey);
        return;
      }
      setError(getErrorMessage(failure));
      setIsRemoving(false);
    }
  }

  return (
    <li className="space-y-3 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-48">
          <p className="font-semibold wrap-anywhere text-ink">{passkey.name}</p>
          <p className="mt-0.5 text-sm text-muted">
            Added {formatDate(passkey.createdAt)}.{' '}
            {passkey.lastUsedAt ? `Last used ${formatDate(passkey.lastUsedAt)}.` : 'Not used yet.'}
          </p>
        </div>
        {isConfirming ? (
          <div className="flex gap-2">
            <Button
              onClick={() => void remove()}
              isLoading={isRemoving}
              loadingLabel="Removing…"
              aria-label={`Confirm removing ${passkey.name}`}
            >
              Remove
            </Button>
            <Button variant="secondary" onClick={() => setIsConfirming(false)} disabled={isRemoving}>
              Keep
            </Button>
          </div>
        ) : (
          <Button
            variant="secondary"
            onClick={() => setIsConfirming(true)}
            aria-label={`Remove ${passkey.name}`}
          >
            Remove
          </Button>
        )}
      </div>
      {error && <Alert tone="error">{error}</Alert>}
    </li>
  );
}

function formatDate(value: string): string {
  return DATE_FORMAT.format(new Date(value));
}
