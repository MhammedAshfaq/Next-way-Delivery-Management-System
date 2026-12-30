import { type InputHTMLAttributes, useId } from 'react';
import { findCountryByPhoneCode } from '../../config/countries';
import { CountryPicker } from './CountryPicker';

interface PhoneFieldProps {
  label: string;
  /** Such as `+971`. */
  countryCode: string;
  onCountryCodeChange: (countryCode: string) => void;
  /** The result of `useForm().field()` for the number without its country code. */
  number: InputHTMLAttributes<HTMLInputElement> & { error?: string };
}

/** A phone number in one box, with the flag and code of its country first. Matches TextField. */
export function PhoneField({
  label,
  countryCode,
  onCountryCodeChange,
  number: { error, ...input },
}: PhoneFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <div
        className={`relative mt-1.5 flex min-h-12 rounded-lg border bg-surface transition-colors duration-150 ${
          error ? 'border-danger' : 'border-field hover:border-ink'
        }`}
      >
        <CountryPicker
          label="Country code"
          value={findCountryByPhoneCode(countryCode)}
          onChange={({ phoneCode }) => onCountryCodeChange(phoneCode)}
          className="shrink-0 rounded-l-lg border-r border-line px-3"
        >
          {countryCode}
        </CountryPicker>
        <input
          {...input}
          id={id}
          type="tel"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          className="w-full min-w-0 rounded-r-lg bg-transparent px-3.5 text-base text-body"
        />
      </div>
      {error && (
        <p id={messageId} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
