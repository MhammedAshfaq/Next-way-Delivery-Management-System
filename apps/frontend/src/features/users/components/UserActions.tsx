import { IconButton, IconLink } from '../../../components/ui/IconButton';
import { editUserPath } from '../../../config/routes';
import { useReturnState } from '../../../hooks/useReturnPath';
import type { User } from '../api/users.api';
import { fullName } from '../format';

interface UserActionsProps {
  user: User;
  canEdit: boolean;
  canDelete: boolean;
  onDelete: () => void;
}

/** The icons at the end of a row. */
export function UserActions({ user, canEdit, canDelete, onDelete }: UserActionsProps) {
  const returnState = useReturnState();
  return (
    <div className="-mx-2.5 flex justify-end">
      {canEdit && (
        <IconLink
          icon="edit"
          label={`Edit ${fullName(user)}`}
          to={editUserPath(user.id)}
          state={returnState}
        />
      )}
      {canDelete && (
        <IconButton
          icon="delete"
          tone="danger"
          label={`Delete ${fullName(user)}`}
          onClick={onDelete}
        />
      )}
    </div>
  );
}
