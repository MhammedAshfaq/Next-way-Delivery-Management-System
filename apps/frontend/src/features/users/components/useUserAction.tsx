import { useState } from 'react';
import { useAppDispatch } from '../../../app/store';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { getErrorMessage } from '../../../lib/api-client';
import { withAccessToken } from '../../auth/session/session.thunks';
import { type User, usersApi } from '../api/users.api';
import { fullName } from '../format';

export type UserAction = 'activate' | 'deactivate' | 'delete';

interface UseUserActionOptions {
  onDone: (action: UserAction) => void;
}

/** Activates, deactivates, or deletes a user. Render `dialog`: it asks before the last two. */
export function useUserAction({ onDone }: UseUserActionOptions) {
  const dispatch = useAppDispatch();
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  // Kept after the dialog closes, so its text does not change while it does.
  const [question, setQuestion] = useState<{ action: UserAction; user: User } | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  async function run(action: UserAction, user: User): Promise<void> {
    setIsBusy(true);
    setError(null);
    try {
      await dispatch(
        withAccessToken((token) =>
          action === 'delete'
            ? usersApi.remove(user.id, token)
            : usersApi.update(
                user.id,
                { status: action === 'activate' ? 'ACTIVE' : 'INACTIVE' },
                token,
              ),
        ),
      );
      onDone(action);
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setIsBusy(false);
      setIsAsking(false);
    }
  }

  function start(action: UserAction, user: User): void {
    if (action === 'activate') {
      void run(action, user);
    } else {
      setQuestion({ action, user });
      setIsAsking(true);
    }
  }

  const isDeleting = question?.action === 'delete';
  const dialog = (
    <ConfirmDialog
      isOpen={isAsking}
      title={
        question ? `${isDeleting ? 'Delete' : 'Deactivate'} ${fullName(question.user)}?` : ''
      }
      description={
        isDeleting
          ? 'They will be signed out at once. This cannot be undone, and their username, mobile number, and email cannot be used again.'
          : 'They will be signed out at once and cannot sign in until you activate them again.'
      }
      confirmLabel={isDeleting ? 'Delete' : 'Deactivate'}
      busyLabel={isDeleting ? 'Deleting…' : 'Deactivating…'}
      cancelLabel="Cancel"
      isBusy={isBusy}
      onConfirm={() => question && void run(question.action, question.user)}
      onCancel={() => setIsAsking(false)}
    />
  );

  return { start, isBusy, error, dialog };
}
