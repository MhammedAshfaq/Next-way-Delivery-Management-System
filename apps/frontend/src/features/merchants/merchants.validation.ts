import { findCountry } from '../../config/countries';
import type { FormErrors } from '../../hooks/useForm';
import { normalizePhoneNumber, phoneNumberError, requiredError } from '../../lib/validation';
import type { MerchantFields } from './api/merchants.api';

export interface MerchantValues {
  name: string;
  phoneCountryCode: string;
  phoneNumber: string;
  address: string;
  country: string;
  taxNumber: string;
}

// These rules mirror the backend's CreateMerchantDto, which stays authoritative.
const NAME_MAX_LENGTH = 200;
const ADDRESS_MAX_LENGTH = 2000;

export function validateMerchant(values: MerchantValues): FormErrors<MerchantValues> {
  return {
    name: requiredError(values.name, 'Enter the merchant name', NAME_MAX_LENGTH),
    phoneNumber: phoneNumberError(values.phoneCountryCode, values.phoneNumber),
    address: requiredError(values.address, 'Enter an address', ADDRESS_MAX_LENGTH),
    taxNumber: taxNumberError(values),
  };
}

export function toMerchantFields(values: MerchantValues, autoAdjust: boolean): MerchantFields {
  return {
    name: values.name.trim(),
    phoneCountryCode: values.phoneCountryCode,
    phoneNumber: normalizePhoneNumber(values.phoneNumber),
    address: values.address.trim(),
    country: values.country,
    taxNumber: normalizeTaxNumber(values.taxNumber) || null,
    autoAdjust,
  };
}

function normalizeTaxNumber(taxNumber: string): string {
  return taxNumber.replace(/\s/g, '').toUpperCase();
}

function taxNumberError({ country: code, taxNumber }: MerchantValues): string | undefined {
  const value = normalizeTaxNumber(taxNumber);
  const country = findCountry(code);
  return !value || !country || country.taxPattern.test(value)
    ? undefined
    : `The ${country.taxLabel} must be ${country.taxFormat}`;
}
