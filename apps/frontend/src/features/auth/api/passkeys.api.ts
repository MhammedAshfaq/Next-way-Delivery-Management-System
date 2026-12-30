import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/browser';
import { apiRequest } from '../../../lib/api-client';
import { parseTokenResponse, type TokenResponse } from './auth.api';

export interface Passkey {
  id: string;
  name: string;
  /** ISO 8601 dates. */
  createdAt: string;
  lastUsedAt: string | null;
}

const PATH = '/auth/passkeys';

export const passkeysApi = {
  loginOptions: async (signal?: AbortSignal): Promise<PublicKeyCredentialRequestOptionsJSON> =>
    parseOptions<PublicKeyCredentialRequestOptionsJSON>(
      await apiRequest(`${PATH}/login/options`, { method: 'POST', signal }),
    ),

  login: async (response: AuthenticationResponseJSON): Promise<TokenResponse> =>
    parseTokenResponse(await apiRequest(`${PATH}/login`, { method: 'POST', body: { response } })),

  registrationOptions: async (
    currentPassword: string,
    accessToken: string,
  ): Promise<PublicKeyCredentialCreationOptionsJSON> =>
    parseOptions<PublicKeyCredentialCreationOptionsJSON>(
      await apiRequest(`${PATH}/registration/options`, {
        method: 'POST',
        body: { currentPassword },
        accessToken,
      }),
    ),

  register: async (
    name: string,
    response: RegistrationResponseJSON,
    accessToken: string,
  ): Promise<Passkey> =>
    parsePasskey(
      await apiRequest(PATH, { method: 'POST', body: { name, response }, accessToken }),
    ),

  list: async (accessToken: string, signal: AbortSignal): Promise<Passkey[]> => {
    const data = await apiRequest<unknown>(PATH, { accessToken, signal });
    if (!Array.isArray(data)) {
      throw new Error('The API returned an unexpected passkey list');
    }
    return data.map(parsePasskey);
  },

  remove: (id: string, accessToken: string) =>
    apiRequest<null>(`${PATH}/${id}`, { method: 'DELETE', accessToken }),
};

/** The browser itself validates the rest of the options. */
function parseOptions<Options extends { challenge: string }>(data: unknown): Options {
  if (
    typeof data === 'object' &&
    data !== null &&
    'options' in data &&
    typeof data.options === 'object' &&
    data.options !== null &&
    'challenge' in data.options &&
    typeof data.options.challenge === 'string'
  ) {
    return data.options as Options;
  }
  throw new Error('The API returned unexpected passkey options');
}

function parsePasskey(data: unknown): Passkey {
  if (
    typeof data === 'object' &&
    data !== null &&
    'id' in data &&
    typeof data.id === 'string' &&
    'name' in data &&
    typeof data.name === 'string' &&
    'createdAt' in data &&
    typeof data.createdAt === 'string' &&
    'lastUsedAt' in data &&
    (data.lastUsedAt === null || typeof data.lastUsedAt === 'string')
  ) {
    const { id, name, createdAt, lastUsedAt } = data;
    return { id, name, createdAt, lastUsedAt };
  }
  throw new Error('The API returned an unexpected passkey');
}
