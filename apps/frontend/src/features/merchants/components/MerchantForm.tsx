import { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { CountryField } from '../../../components/ui/CountryField';
import { PhoneField } from '../../../components/ui/PhoneField';
import { TextField } from '../../../components/ui/TextField';
import { DEFAULT_COUNTRY, findCountry } from '../../../config/countries';
import { useForm } from '../../../hooks/useForm';
import type { MerchantFields } from '../api/merchants.api';
import { type MerchantValues, toMerchantFields, validateMerchant } from '../merchants.validation';

interface MerchantFormProps {
  initialValues: MerchantValues;
  initialAutoAdjust: boolean;
  submitLabel: string;
  submittingLabel: string;
  cancelTo: string;
  onSubmit: (merchant: MerchantFields) => Promise<void>;
}

export function MerchantForm({
  initialValues,
  initialAutoAdjust,
  submitLabel,
  submittingLabel,
  cancelTo,
  onSubmit,
}: MerchantFormProps) {
  const [autoAdjust, setAutoAdjust] = useState(initialAutoAdjust);
  const { values, field, setValue, handleSubmit, submitError, isSubmitting } = useForm({
    initialValues,
    validate: validateMerchant,
    onSubmit: (submitted) => onSubmit(toMerchantFields(submitted, autoAdjust)),
  });
  const { taxLabel, taxFormat } = findCountry(values.country) ?? DEFAULT_COUNTRY;

  return (
    // noValidate: useForm shows its own messages instead of the browser's pop-ups.
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="mt-6 rounded-lg border border-line bg-surface p-5 md:p-6"
    >
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <TextField {...field('name')} label="Merchant name" autoComplete="off" />
        <PhoneField
          label="Phone"
          countryCode={values.phoneCountryCode}
          onCountryCodeChange={(code) => {
            setValue('phoneCountryCode', code);
            // Clears its error, which was about the length in the other country.
            setValue('phoneNumber', values.phoneNumber);
          }}
          number={field('phoneNumber')}
        />
        <div className="sm:col-span-2">
          <TextField {...field('address')} label="Address" autoComplete="off" />
        </div>
        <CountryField
          label="Country"
          value={values.country}
          onChange={(code) => {
            setValue('country', code);
            // Clears its error, which was about the format of the other country.
            setValue('taxNumber', values.taxNumber);
          }}
        />
        <TextField
          {...field('taxNumber')}
          // The country decides what the tax number is called.
          label={`${taxLabel} (optional)`}
          hint={taxFormat.charAt(0).toUpperCase() + taxFormat.slice(1)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={autoAdjust}
            onChange={(event) => setAutoAdjust(event.target.checked)}
            className="size-5 shrink-0 accent-signal"
          />
          Auto adjust
        </label>
      </div>
      {/* Beside the button, because the top of a long form may be out of view. */}
      {submitError && (
        <div className="mt-6">
          <Alert tone="error">{submitError}</Alert>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button type="submit" isLoading={isSubmitting} loadingLabel={submittingLabel}>
          {submitLabel}
        </Button>
        <ButtonLink to={cancelTo} variant="secondary">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
