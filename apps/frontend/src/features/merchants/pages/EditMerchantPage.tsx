import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useAppDispatch } from '../../../app/store';
import { LoadState } from '../../../components/ui/LoadState';
import { PageHeading } from '../../../components/ui/PageHeading';
import { RecordNotFound } from '../../../components/ui/RecordNotFound';
import { ROUTES } from '../../../config/routes';
import { useReturnPath } from '../../../hooks/useReturnPath';
import { withAccessToken } from '../../auth/session/session.thunks';
import { useAuthorizedLoad } from '../../auth/session/useAuthorizedLoad';
import { type MerchantFields, merchantsApi } from '../api/merchants.api';
import { MerchantForm } from '../components/MerchantForm';

/** The API refuses changes from anyone who may not make them. */
export function EditMerchantPage() {
  const { id = '' } = useParams();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  // Back to the list or the details page, whichever opened this form.
  const returnPath = useReturnPath() ?? ROUTES.merchants;
  const {
    data: merchant,
    error,
    isNotFound,
    reload,
  } = useAuthorizedLoad(
    useCallback((token: string, signal: AbortSignal) => merchantsApi.get(id, token, signal), [id]),
  );

  if (isNotFound) {
    return <RecordNotFound noun="merchant" listPath={ROUTES.merchants} />;
  }
  if (error || !merchant) {
    return (
      <>
        <PageHeading title="Edit merchant" />
        <div className="mt-6">
          <LoadState error={error} onRetry={reload} loadingLabel="Loading merchant…" />
        </div>
      </>
    );
  }

  async function save(changes: MerchantFields): Promise<void> {
    await dispatch(withAccessToken((token) => merchantsApi.update(id, changes, token)));
    await navigate(returnPath);
  }

  return (
    <div className="motion-safe:animate-enter">
      <PageHeading title="Edit merchant" description={merchant.merchantCode} />
      <MerchantForm
        key={merchant.id}
        initialValues={{
          name: merchant.name,
          phoneCountryCode: merchant.phoneCountryCode,
          phoneNumber: merchant.phoneNumber,
          address: merchant.address,
          country: merchant.country,
          taxNumber: merchant.taxNumber ?? '',
        }}
        initialAutoAdjust={merchant.autoAdjust}
        submitLabel="Save changes"
        submittingLabel="Saving…"
        cancelTo={returnPath}
        onSubmit={save}
      />
    </div>
  );
}
