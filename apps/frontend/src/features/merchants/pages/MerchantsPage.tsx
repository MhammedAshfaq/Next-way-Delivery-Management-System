import { useCallback } from 'react';
import { PageTabs } from '../../../components/layout/PageTabs';
import { Alert } from '../../../components/ui/Alert';
import { ButtonLink } from '../../../components/ui/Button';
import { LoadState } from '../../../components/ui/LoadState';
import { Pagination } from '../../../components/ui/Pagination';
import { RowActions } from '../../../components/ui/RowActions';
import { SearchField } from '../../../components/ui/SearchField';
import { editMerchantPath, ROUTES } from '../../../config/routes';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useListParams } from '../../../hooks/useListParams';
import { useReturnState } from '../../../hooks/useReturnPath';
import { hasPermission, useSignedInUser } from '../../auth/session/signed-in-user';
import { useAuthorizedLoad } from '../../auth/session/useAuthorizedLoad';
import { merchantsApi } from '../api/merchants.api';
import { MerchantTable } from '../components/MerchantTable';
import { useDeleteMerchant } from '../components/useDeleteMerchant';

/** The API's limit. */
const SEARCH_MAX_LENGTH = 100;
const PAGE_SIZE = 20;

export function MerchantsPage() {
  useDocumentTitle('Merchants');
  const me = useSignedInUser();
  const returnState = useReturnState();
  const { page, search, goToPage, searchFor } = useListParams();
  const { data, error, reload } = useAuthorizedLoad(
    useCallback(
      (token: string, signal: AbortSignal) =>
        merchantsApi.list({ pagination: { page, pageSize: PAGE_SIZE }, search }, token, signal),
      [page, search],
    ),
  );
  const deletion = useDeleteMerchant({
    onDeleted: () => {
      if (page > 1 && data?.items.length === 1) {
        // That was the last one on this page.
        goToPage(page - 1);
      } else {
        reload();
      }
    },
  });
  const canEdit = hasPermission(me, 'merchants:update');
  const canDelete = hasPermission(me, 'merchants:delete');

  return (
    <>
      {/* Hidden, because the navbar and the tab already say it. */}
      <h1 className="sr-only">Merchants</h1>
      <PageTabs
        label="Merchants"
        tabs={[{ to: ROUTES.merchants, label: 'Merchants' }]}
        action={
          hasPermission(me, 'merchants:create') && (
            <ButtonLink to={ROUTES.createMerchant} state={returnState}>
              Create merchant
            </ButtonLink>
          )
        }
      />
      <div className="mt-5 flex flex-col gap-4 motion-safe:animate-enter">
        <SearchField
          label="Search merchants"
          placeholder="Search code or name"
          maxLength={SEARCH_MAX_LENGTH}
          value={search}
          onSearch={searchFor}
        />
        {deletion.error && <Alert tone="error">{deletion.error}</Alert>}
        {error || !data ? (
          <LoadState error={error} onRetry={reload} loadingLabel="Loading merchants…" />
        ) : (
          <>
            <MerchantTable
              // A new page starts at the top of the table.
              key={data.page}
              merchants={data.items}
              emptyText={search ? `No merchants found for “${search}”` : 'No merchants found'}
              renderActions={
                canEdit || canDelete
                  ? (merchant) => (
                      <RowActions
                        name={merchant.name}
                        editTo={canEdit ? editMerchantPath(merchant.id) : undefined}
                        onDelete={canDelete ? () => deletion.ask(merchant) : undefined}
                      />
                    )
                  : undefined
              }
            />
            <Pagination {...data} noun="merchant" onChange={goToPage} />
          </>
        )}
        {deletion.dialog}
      </div>
    </>
  );
}
