import { expect, type Page, test } from '@playwright/test';
import { homeHeading, mockAuthApi, PASSWORD, signIn, signOut } from './support/auth-api';

// Chromium's virtual authenticator stands in for Face ID. The mocked API does not check
// signatures; the backend's own tests cover how a passkey is accepted or refused.

async function addVirtualDevice(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send('WebAuthn.enable');
  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return {
    refuseUser: () =>
      client.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false }),
  };
}

/** The virtual device answers suggestions at once, so button tests turn suggestions off. */
async function disableSuggestions(page: Page): Promise<void> {
  await page.addInitScript(() => {
    PublicKeyCredential.isConditionalMediationAvailable = () => Promise.resolve(false);
  });
}

async function addPasskey(page: Page, name: string): Promise<void> {
  await page.getByLabel('Passkey name').fill(name);
  await page.getByLabel('Current password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Add passkey' }).click();
}

const passkeyButton = (page: Page) => page.getByRole('button', { name: 'Sign in with a passkey' });

test('adds a passkey, signs in with the button, and removes it', async ({ page }) => {
  const api = await mockAuthApi(page);
  await addVirtualDevice(page);
  await disableSuggestions(page);
  await page.goto('/settings/passkeys');
  await signIn(page);
  await expect(page.getByText('You have no passkeys yet')).toBeVisible();

  await addPasskey(page, 'My iPhone');
  await expect(page.getByRole('status')).toContainText('My iPhone is ready');
  expect(api.calls['passkeys/registration/options']).toEqual([{ currentPassword: PASSWORD }]);

  await signOut(page);
  await passkeyButton(page).click();
  await expect(homeHeading(page)).toBeVisible();
  expect(api.calls['passkeys/login']).toHaveLength(1);

  // Settings opens on passkeys.
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Remove My iPhone' }).click();
  await page.getByRole('button', { name: 'Confirm removing My iPhone' }).click();
  await expect(page.getByText('You have no passkeys yet')).toBeVisible();
});

test('signs in from the username suggestions', async ({ page }) => {
  await mockAuthApi(page);
  await addVirtualDevice(page);
  await page.goto('/settings/passkeys');
  await signIn(page);
  await addPasskey(page, 'My iPhone');
  await expect(page.getByRole('status')).toContainText('My iPhone is ready');
  await signOut(page);
  await expect(homeHeading(page)).toBeVisible();
});

test('does not repeat a refused passkey', async ({ page }) => {
  const api = await mockAuthApi(page);
  await addVirtualDevice(page);
  await page.goto('/settings/passkeys');
  await signIn(page);
  await addPasskey(page, 'My iPhone');
  await expect(page.getByRole('status')).toContainText('My iPhone is ready');

  api.fail('passkeys/login', { status: 401, message: 'This passkey could not be verified.' });
  await signOut(page);
  await expect(page.getByRole('alert')).toHaveText('This passkey could not be verified.');
  await page.waitForTimeout(500);
  expect(api.calls['passkeys/login']).toHaveLength(1);

  // The password still works.
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();
});

test('explains when the device does not confirm the user', async ({ page }) => {
  const api = await mockAuthApi(page);
  const device = await addVirtualDevice(page);
  await disableSuggestions(page);
  await page.goto('/login');
  await device.refuseUser();
  await passkeyButton(page).click();
  await expect(page.getByRole('alert')).toContainText('sign in with your password');
  expect(api.calls['passkeys/login']).toBeUndefined();
});

test('requires the current password to add a passkey', async ({ page }) => {
  const api = await mockAuthApi(page);
  await addVirtualDevice(page);
  await page.goto('/settings/passkeys');
  await signIn(page);
  api.fail('passkeys/registration/options', { status: 401, message: 'Invalid current password' });
  await addPasskey(page, 'My iPhone');
  await expect(page.getByRole('alert')).toHaveText('Invalid current password');
  expect(api.calls.refresh).toBeUndefined();
});

test('offers a retry when the passkey list cannot load', async ({ page }) => {
  const api = await mockAuthApi(page);
  api.fail('passkeys', { status: 500, message: 'Internal server error' });
  await page.goto('/settings/passkeys');
  await signIn(page);
  await expect(page.getByRole('alert')).toHaveText('Internal server error');
  api.fail('passkeys', null);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('You have no passkeys yet')).toBeVisible();
});
