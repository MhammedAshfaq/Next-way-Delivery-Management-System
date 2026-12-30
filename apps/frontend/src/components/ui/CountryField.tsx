import { useId } from 'react';
import { DEFAULT_COUNTRY, findCountry } from '../../config/countries';
import { CountryPicker } from './CountryPicker';

interface CountryFieldProps {
  label: string;
  /** Such as `AE`. */
  value: string;
  onChange: (code: string) => void;
}

/** A labelled country with its flag. Matches SelectField. */
export function CountryField({ label, value, onChange }: CountryFieldProps) {
  const id = useId();
  const country = findCountry(value) ?? DEFAULT_COUNTRY;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="relative mt-1.5">
        <CountryPicker
          id={id}
          label={label}
          value={country}
          onChange={({ code }) => onChange(code)}
          className="min-h-12 w-full rounded-lg border border-field bg-surface px-3.5 transition-colors duration-150 hover:border-ink"
        >
          <span className="min-w-0 flex-1 truncate text-left">{country.name}</span>
        </CountryPicker>
      </div>
    </div>
  );
}
