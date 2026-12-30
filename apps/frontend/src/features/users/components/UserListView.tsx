import { useCallback } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { LoadState } from '../../../components/ui/LoadState';
import { Pagination } from '../../../components/ui/Pagination';
import { RowActions } from '../../../components/ui/RowActions';
import { SearchField } from '../../../components/ui/SearchField';
import { editUserPath } from '../../../config/routes';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useListParams } from '../../../hooks/useListParams';
import { useSignedInUser } from '../../auth/session/signed-in-user';
import { useAuthorizedLoad } from '../../auth/session/useAuthorizedLoad';
import { canChange } from '../access';
import { usersApi } from '../api/users.api';
import { fullName } from '../format';
import { UserTable } from './UserTable';
import { useUserAction } from './useUserAction';

/** The API's limit. */
const SEARCH_MAX_LENGTH = 100;
const PAGE_SIZE = 20;

/** One tab: a page of users or of admins, with the same columns and actions. */
export function UserListView({ isAdmins }: { isAdmins: boolean }) {
  const title = isAdmins ? 'Admins' : 'Users';
  const noun = title.toLowerCase();
  useDocumentTitle(title);
  const me = useSignedInUser();
  const { page, search, goToPage, searchFor } = useListParams();
  const { data, error, reload } = useAuthorizedLoad(
    useCallback(
      (token: string, signal: AbortSignal) =>
        usersApi.list(
          {
            type: isAdmins ? 'admins' : 'users',
            pagination: { page, pageSize: PAGE_SIZE },
            search,
          },
          token,
          signal,
        ),
      [isAdmins, page, search],
    ),
  );
  const action = useUserAction({
    onDone: () => {
      if (page > 1 && data?.items.length === 1) {
        // That was the last one on this page.
        goToPage(page - 1);
      } else {
        reload();
      }
    },
  });
  const canEdit = canChange(me, 'users:update', isAdmins);
  const canDelete = canChange(me, 'users:delete', isAdmins);

  return (
    <div className="flex flex-col gap-4 motion-safe:animate-enter">
      <SearchField
        label={`Search ${noun}`}
        placeholder="Search code, name, or email"
        maxLength={SEARCH_MAX_LENGTH}
        value={search}
        onSearch={searchFor}
      />
      {action.error && <Alert tone="error">{action.error}</Alert>}
      {error || !data ? (
        <LoadState error={error} onRetry={reload} loadingLabel={`Loading ${noun}…`} />
      ) : (
        <>
          <UserTable
            // A new page starts at the top of the table.
            key={data.page}
            label={title}
            users={data.items}
            emptyText={search ? `No ${noun} found for “${search}”` : `No ${noun} found`}
            renderActions={
              canEdit || canDelete
                ? (user) => (
                    <RowActions
                      name={fullName(user)}
                      editTo={canEdit ? editUserPath(user.id) : undefined}
                      onDelete={canDelete ? () => action.start('delete', user) : undefined}
                    />
                  )
                : undefined
            }
          />
          <Pagination {...data} noun={isAdmins ? 'admin' : 'user'} onChange={goToPage} />
        </>
      )}
      {action.dialog}
    </div>
  );
}
