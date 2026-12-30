import { useReturnState } from '../../hooks/useReturnPath';
import { IconButton, IconLink } from './IconButton';

interface RowActionsProps {
  /** What the row is about, such as "Sara Khan". */
  name: string;
  /** The form to open. Leave it out when the signed-in user may not edit. */
  editTo?: string;
  /** Leave it out when the signed-in user may not delete. Ask before deleting. */
  onDelete?: () => void;
}

/** The icons at the end of a row. */
export function RowActions({ name, editTo, onDelete }: RowActionsProps) {
  const returnState = useReturnState();
  return (
    <div className="-mx-2.5 flex justify-end">
      {editTo && <IconLink icon="edit" label={`Edit ${name}`} to={editTo} state={returnState} />}
      {onDelete && (
        <IconButton icon="delete" tone="danger" label={`Delete ${name}`} onClick={onDelete} />
      )}
    </div>
  );
}
