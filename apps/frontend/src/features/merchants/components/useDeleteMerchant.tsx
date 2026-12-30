import { useState } from 'react';
import { useAppDispatch } from '../../../app/store';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { getErrorMessage } from '../../../lib/api-client';
import { withAccessToken } from '../../auth/session/session.thunks';
import { type Merchant, merchantsApi } from '../api/merchants.api';

/** Deletes a merchant after asking. Render `dialog`, and call `ask` from a button. */
export function useDeleteMerchant({ onDeleted }: { onDeleted: () => void }) {
  const dispatch = useAppDispatch();
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  // Kept after the dialog closes, so its text does not change while it does.
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  async function remove({ id }: Merchant): Promise<void> {
    setIsDeleting(true);
    setError(null);
    try {
      await dispatch(withAccessToken((token) => merchantsApi.remove(id, token)));
      onDeleted();
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setIsDeleting(false);
      setIsAsking(false);
    }
  }

  function ask(next: Merchant): void {
    setMerchant(next);
    setIsAsking(true);
  }

  const dialog = (
    <ConfirmDialog
      isOpen={isAsking}
      title={merchant ? `Delete ${merchant.name}?` : ''}
      description="It will disappear from the merchants list. This cannot be undone."
      confirmLabel="Delete"
      busyLabel="Deleting…"
      cancelLabel="Cancel"
      isBusy={isDeleting}
      onConfirm={() => merchant && void remove(merchant)}
      onCancel={() => setIsAsking(false)}
    />
  );

  return { ask, isDeleting, error, dialog };
}
