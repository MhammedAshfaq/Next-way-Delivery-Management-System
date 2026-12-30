interface Country {
  /** ISO 3166-1 alpha-2 code, such as `AE`. */
  code: string;
  /** With the plus sign, such as `+971`. */
  phoneCode: string;
  /** What the tax number is called there. */
  taxLabel: string;
  taxPattern: RegExp;
  /** Describes `taxPattern` in error messages. */
  taxFormat: string;
}

const GENERAL_TAX_FORMAT = {
  taxPattern: /^[A-Z0-9]{4,32}$/,
  taxFormat: '4 to 32 letters or digits',
};

/** The countries NEXTWAY works with: the six GCC countries. Keep the web app's `config/countries.ts` the same. */
export const COUNTRIES: readonly Country[] = [
  {
    code: 'AE',
    phoneCode: '+971',
    taxLabel: 'TRN',
    taxPattern: /^[0-9]{15}$/,
    taxFormat: '15 digits',
  },
  { code: 'SA', phoneCode: '+966', taxLabel: 'VAT number', ...GENERAL_TAX_FORMAT },
  { code: 'OM', phoneCode: '+968', taxLabel: 'VAT number', ...GENERAL_TAX_FORMAT },
  { code: 'QA', phoneCode: '+974', taxLabel: 'Tax number', ...GENERAL_TAX_FORMAT },
  { code: 'BH', phoneCode: '+973', taxLabel: 'VAT number', ...GENERAL_TAX_FORMAT },
  { code: 'KW', phoneCode: '+965', taxLabel: 'Tax number', ...GENERAL_TAX_FORMAT },
];

export const COUNTRY_CODES = COUNTRIES.map(({ code }) => code);
export const PHONE_COUNTRY_CODES = COUNTRIES.map(({ phoneCode }) => phoneCode);
