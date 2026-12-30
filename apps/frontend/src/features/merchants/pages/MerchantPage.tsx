import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Alert } from '../../../components/ui/Alert';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { BackLink, DetailsRow, DetailsSection } from '../../../components/ui/Details';
import { LoadState } from '../../../components/ui/LoadState';
import { RecordNotFound } from '../../../components/ui/RecordNotFound';
import { findCountry } from '../../../config/countries';
import { editMerchantPath, ROUTES } from '../../../config/routes';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useReturnState } from '../../../hooks/useReturnPath';
import { formatDate, formatPhone } from '../../../lib/format';
import { hasPermission, useSignedInUser } from '../../auth/session/signed-in-user';
import { useAuthorizedLoad } from '../../auth/session/useAuthorizedLoad';
import { type Merchant, merchantsApi } from '../api/merchants.api';
import { AutoAdjustBadge } from '../components/AutoAdjustBadge';
import { useDeleteMerchant } from '../components/useDeleteMerchant';

/** Everything about one merchant. */
export function MerchantPage() {
  useDocumentTitle('Merchant details');
  const { id = '' } = useParams();
  const { data, error, isNotFound, reload } = useAuthorizedLoad(
    useCallback((token: string, signal: AbortSignal) => merchantsApi.get(id, token, signal), [id]),
  );
  if (isNotFound) {
    return <RecordNotFound noun="merchant" listPath={ROUTES.merchants} />;
  }
  return error || !data ? (
    <LoadState error={error} onRetry={reload} loadingLabel="Loading merchant…" />
  ) : (
    <Details key={data.id} merchant={data} />
  );
}

function Details({ merchant }: { merchant: Merchant }) {
  const me = useSignedInUser();
  const navigate = useNavigate();
  const returnState = useReturnState();
  const deletion = useDeleteMerchant({ onDeleted: () => void navigate(ROUTES.merchants) });
  const country = findCountry(merchant.country);

  return (
    <div className="space-y-5 motion-safe:animate-enter">
      <BackLink to={ROUTES.merchants}>All merchants</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold wrap-anywhere text-ink">{merchant.name}</h1>
          <p className="mt-1 text-muted">{merchant.merchantCode}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {hasPermission(me, 'merchants:update') && (
            <ButtonLink to={editMerchantPath(merchant.id)} state={returnState} variant="secondary">
              Edit
            </ButtonLink>
          )}
          {hasPermission(me, 'merchants:delete') && (
            <Button
              variant="secondary"
              disabled={deletion.isDeleting}
              onClick={() => deletion.ask(merchant)}
            >
              Delete
            </Button>
          )}
        </div>
      </div>
      {deletion.error && <Alert tone="error">{deletion.error}</Alert>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <DetailsSection title="Contact">
          <DetailsRow label="Phone">
            {formatPhone(merchant.phoneCountryCode, merchant.phoneNumber)}
          </DetailsRow>
          <DetailsRow label="Address">{merchant.address}</DetailsRow>
          <DetailsRow label="Country">{country?.name ?? merchant.country}</DetailsRow>
        </DetailsSection>
        <DetailsSection title="Business">
          <DetailsRow label={country?.taxLabel ?? 'Tax number'}>
            {merchant.taxNumber ?? '–'}
          </DetailsRow>
          <DetailsRow label="Auto adjust">
            <AutoAdjustBadge isEnabled={merchant.autoAdjust} />
          </DetailsRow>
          <DetailsRow label="Created">{formatDate(merchant.createdAt)}</DetailsRow>
        </DetailsSection>
      </div>
      {deletion.dialog}
    </div>
  );
}
