import { apiRequest, apiRequestById } from '../../../lib/api-client';
import { isRecord, type ListPage, parseListPage } from '../../../lib/parse';

export interface MerchantFields {
  name: string;
  phoneCountryCode: string;
  phoneNumber: string;
  address: string;
  /** Such as `AE`. Always sent together with `taxNumber`, because it decides the format. */
  country: string;
  taxNumber: string | null;
  autoAdjust: boolean;
}

export interface Merchant extends MerchantFields {
  id: string;
  merchantCode: string;
  createdAt: string;
}

export interface MerchantListQuery {
  pagination: { page: number; pageSize: number };
  /** Part of a merchant code or name. Empty for every merchant. */
  search: string;
}

const PATH = '/admin/merchants';

export const merchantsApi = {
  list: async (
    body: MerchantListQuery,
    accessToken: string,
    signal: AbortSignal,
  ): Promise<ListPage<Merchant>> =>
    parseListPage(
      await apiRequest<unknown>(`${PATH}/list`, { method: 'POST', body, accessToken, signal }),
      parseMerchant,
    ),

  get: async (id: string, accessToken: string, signal: AbortSignal): Promise<Merchant> =>
    parseMerchant(await apiRequestById<unknown>(`${PATH}/${id}`, { accessToken, signal })),

  create: (body: MerchantFields, accessToken: string) =>
    apiRequest<unknown>(PATH, { method: 'POST', body, accessToken }),

  update: (id: string, body: MerchantFields, accessToken: string) =>
    apiRequest<unknown>(`${PATH}/${id}`, { method: 'PATCH', body, accessToken }),

  remove: (id: string, accessToken: string) =>
    apiRequest<null>(`${PATH}/${id}`, { method: 'DELETE', accessToken }),
};

function parseMerchant(data: unknown): Merchant {
  if (
    isRecord(data) &&
    typeof data.id === 'string' &&
    typeof data.merchantCode === 'string' &&
    typeof data.name === 'string' &&
    typeof data.phoneCountryCode === 'string' &&
    typeof data.phoneNumber === 'string' &&
    typeof data.address === 'string' &&
    typeof data.country === 'string' &&
    (data.taxNumber === null || typeof data.taxNumber === 'string') &&
    typeof data.autoAdjust === 'boolean' &&
    typeof data.createdAt === 'string'
  ) {
    return {
      id: data.id,
      merchantCode: data.merchantCode,
      name: data.name,
      phoneCountryCode: data.phoneCountryCode,
      phoneNumber: data.phoneNumber,
      address: data.address,
      country: data.country,
      taxNumber: data.taxNumber,
      autoAdjust: data.autoAdjust,
      createdAt: data.createdAt,
    };
  }
  throw new Error('The API returned an unexpected merchant');
}
