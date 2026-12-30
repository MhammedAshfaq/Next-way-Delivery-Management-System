import { useNavigate } from 'react-router';
import { useAppDispatch } from '../../../app/store';
import { PageHeading } from '../../../components/ui/PageHeading';
import { DEFAULT_COUNTRY } from '../../../config/countries';
import { ROUTES } from '../../../config/routes';
import { useReturnPath } from '../../../hooks/useReturnPath';
import { withAccessToken } from '../../auth/session/session.thunks';
import { type MerchantFields, merchantsApi } from '../api/merchants.api';
import { MerchantForm } from '../components/MerchantForm';
import type { MerchantValues } from '../merchants.validation';

const EMPTY: MerchantValues = {
  name: '',
  phoneCountryCode: DEFAULT_COUNTRY.phoneCode,
  phoneNumber: '',
  address: '',
  country: DEFAULT_COUNTRY.code,
  taxNumber: '',
};

/** The API refuses it from anyone who may not create merchants. */
export function CreateMerchantPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const returnPath = useReturnPath();

  async function create(merchant: MerchantFields): Promise<void> {
    await dispatch(withAccessToken((token) => merchantsApi.create(merchant, token)));
    // The new merchant is at the top of the list.
    await navigate(ROUTES.merchants);
  }

  return (
    <div className="motion-safe:animate-enter">
      <PageHeading title="Create merchant" description="The merchant code is given automatically." />
      <MerchantForm
        initialValues={EMPTY}
        initialAutoAdjust={false}
        submitLabel="Create merchant"
        submittingLabel="Creating…"
        cancelTo={returnPath ?? ROUTES.merchants}
        onSubmit={create}
      />
    </div>
  );
}
