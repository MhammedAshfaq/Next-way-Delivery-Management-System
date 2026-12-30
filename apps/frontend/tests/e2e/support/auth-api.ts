import type { Page, Route } from '@playwright/test';

export const PASSWORD = 'correct horse battery';

interface Failure {
  status: number;
  message: string;
}

export interface MockApi {
  /** Request bodies by path after `/api/auth/`, such as `login`, in the order received. */
  calls: Record<string, unknown[]>;
  /** Makes an endpoint fail until it is called with null. */
  fail: (endpoint: string, failure: Failure | null) => void;
}

const SESSION_ENDPOINTS = ['login', 'refresh', 'passkeys/login'];
const CHALLENGE = 'c'.repeat(43);

/** Answers the auth API inside the browser, so tests need no database or accounts. */
export async function mockAuthApi(page: Page, permissions: string[] = []): Promise<MockApi> {
  const calls: Record<string, unknown[]> = {};
  const failures = new Map<string, Failure>();
  let passkeys: { id: string; name: string; createdAt: string; lastUsedAt: null }[] = [];
  let theme = 'LIGHT';
  let issued = 0;

  function respond(endpoint: string, method: string, body: unknown): unknown {
    if (SESSION_ENDPOINTS.includes(endpoint)) {
      issued += 1;
      return {
        accessToken: `access-${issued}`,
        refreshToken: `refresh-${issued}`.padEnd(43, '0'),
        tokenType: 'Bearer',
        expiresIn: 600,
      };
    }
    if (endpoint === 'me') {
      if (method === 'PATCH') {
        ({ theme } = body as { theme: string });
      }
      return { username: 'ops.admin', firstName: 'Ops', lastName: 'Admin', theme, permissions };
    }
    if (endpoint === 'passkeys/login/options') {
      return { options: { challenge: CHALLENGE, rpId: 'localhost', userVerification: 'required' } };
    }
    if (endpoint === 'passkeys/registration/options') {
      return {
        options: {
          challenge: CHALLENGE,
          rp: { id: 'localhost', name: 'NEXTWAY' },
          user: { id: 'dXNlci1pZA', name: 'ops.admin', displayName: 'Ops Admin' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
          authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        },
      };
    }
    if (endpoint === 'passkeys' && method === 'POST') {
      const { name } = body as { name: string };
      const passkey = {
        id: `passkey-${passkeys.length + 1}`,
        name,
        createdAt: '2026-12-29T10:00:00.000Z',
        lastUsedAt: null,
      };
      passkeys = [passkey, ...passkeys];
      return passkey;
    }
    if (endpoint === 'passkeys') {
      return passkeys;
    }
    if (method === 'DELETE') {
      passkeys = passkeys.filter(({ id }) => endpoint !== `passkeys/${id}`);
    }
    return null;
  }

  await page.route('**/api/auth/**', async (route) => {
    const request = route.request();
    const endpoint = new URL(request.url()).pathname.replace('/api/auth/', '');
    const body: unknown = request.postDataJSON();
    (calls[endpoint] ??= []).push(body);
    const failure = failures.get(endpoint);
    if (failure) {
      await reply(route, failure.status, failure.message, null);
    } else {
      await reply(route, 200, 'OK', respond(endpoint, request.method(), body));
    }
  });

  return {
    calls,
    fail: (endpoint, failure) => {
      if (failure) {
        failures.set(endpoint, failure);
      } else {
        failures.delete(endpoint);
      }
    },
  };
}

export async function signIn(page: Page): Promise<void> {
  await page.getByLabel('Username').fill('ops.admin');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

export async function signOut(page: Page): Promise<void> {
  // In the menu on wide screens, and in the navbar on phones.
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click();
}

export const homeHeading = (page: Page) => page.getByRole('heading', { name: 'You’re signed in' });
export const loginHeading = (page: Page) => page.getByRole('heading', { name: 'Sign in' });

export function reply(route: Route, status: number, message: string, data: unknown): Promise<void> {
  const success = status < 400;
  return route.fulfill({
    status,
    json: { success, status, message, data, error: success ? null : { code: 'ERROR', details: [] } },
  });
}
