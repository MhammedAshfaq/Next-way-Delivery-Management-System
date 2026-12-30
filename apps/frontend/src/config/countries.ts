import aeFlag from '../assets/flags/ae.svg';
import bhFlag from '../assets/flags/bh.svg';
import kwFlag from '../assets/flags/kw.svg';
import omFlag from '../assets/flags/om.svg';
import qaFlag from '../assets/flags/qa.svg';
import saFlag from '../assets/flags/sa.svg';

export interface Country {
  /** ISO 3166-1 alpha-2 code, such as `AE`. */
  code: string;
  name: string;
  /** The address of its picture. Emoji flags show only letters on Windows. */
  flag: string;
  /** With the plus sign, such as `+971`. */
  phoneCode: string;
  /** How many digits a mobile number has, without the country code and the first 0. */
  mobileDigits: number;
  /** Only where landlines have another length than mobiles. */
  landline?: { digits: number; pattern: RegExp };
  /** What the tax number is called there. */
  taxLabel: string;
  taxPattern: RegExp;
  /** Describes `taxPattern`, such as "15 digits". */
  taxFormat: string;
}

const GENERAL_TAX_FORMAT = {
  taxPattern: /^[A-Z0-9]{4,32}$/,
  taxFormat: '4 to 32 letters or digits',
};

/**
 * The countries NEXTWAY works with: the six GCC countries. The first one is chosen in new forms.
 * The backend's `countries.constants.ts` has the same list and stays authoritative.
 */
export const COUNTRIES: readonly [Country, ...Country[]] = [
  {
    code: 'AE',
    name: 'United Arab Emirates',
    flag: aeFlag,
    phoneCode: '+971',
    mobileDigits: 9,
    // Area codes. A number starting with 5 is a mobile.
    landline: { digits: 8, pattern: /^[234679][0-9]{7}$/ },
    taxLabel: 'TRN',
    taxPattern: /^[0-9]{15}$/,
    taxFormat: '15 digits',
  },
  {
    code: 'SA',
    name: 'Saudi Arabia',
    flag: saFlag,
    phoneCode: '+966',
    mobileDigits: 9,
    taxLabel: 'VAT number',
    ...GENERAL_TAX_FORMAT,
  },
  {
    code: 'OM',
    name: 'Oman',
    flag: omFlag,
    phoneCode: '+968',
    mobileDigits: 8,
    taxLabel: 'VAT number',
    ...GENERAL_TAX_FORMAT,
  },
  {
    code: 'QA',
    name: 'Qatar',
    flag: qaFlag,
    phoneCode: '+974',
    mobileDigits: 8,
    taxLabel: 'Tax number',
    ...GENERAL_TAX_FORMAT,
  },
  {
    code: 'BH',
    name: 'Bahrain',
    flag: bhFlag,
    phoneCode: '+973',
    mobileDigits: 8,
    taxLabel: 'VAT number',
    ...GENERAL_TAX_FORMAT,
  },
  {
    code: 'KW',
    name: 'Kuwait',
    flag: kwFlag,
    phoneCode: '+965',
    mobileDigits: 8,
    taxLabel: 'Tax number',
    ...GENERAL_TAX_FORMAT,
  },
];

export const DEFAULT_COUNTRY = COUNTRIES[0];

export function findCountry(code: string): Country | undefined {
  return COUNTRIES.find((country) => country.code === code);
}

/** Forms only offer codes from the list, so the default is never used for a real choice. */
export function findCountryByPhoneCode(phoneCode: string): Country {
  return COUNTRIES.find((country) => country.phoneCode === phoneCode) ?? DEFAULT_COUNTRY;
}
