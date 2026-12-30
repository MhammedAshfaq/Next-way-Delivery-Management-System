import { expect, test } from '@playwright/test';
import { homeHeading, loginHeading, mockAuthApi, PASSWORD, signIn, signOut } from './support/auth-api';

const NEW_PASSWORD = 'a brand new password';
const RESET_TOKEN = 'r'.repeat(43);

test('signs in, stays signed in after a reload, and signs out', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/');
  await expect(page).toHaveURL('/login');

  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();
  expect(api.calls.login).toEqual([{ username: 'ops.admin', password: PASSWORD }]);

  await page.reload();
  await expect(homeHeading(page)).toBeVisible();
  // One request only: using a refresh token twice makes the backend end the session.
  expect(api.calls.refresh).toHaveLength(1);

  await signOut(page);
  await expect(loginHeading(page)).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
  expect(api.calls.logout).toHaveLength(1);
  await page.goto('/');
  await expect(loginHeading(page)).toBeVisible();
});

test('returns to the requested page after signing in', async ({ page }) => {
  await mockAuthApi(page);
  await page.goto('/settings/change-password');
  await expect(page).toHaveURL('/login');
  await signIn(page);
  await expect(page).toHaveURL('/settings/change-password');
});

test('checks required fields before calling the API', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Enter your username or email')).toBeVisible();
  await expect(page.getByText('Enter your password')).toBeVisible();
  await expect(page.getByLabel('Username')).toBeFocused();
  expect(api.calls.login).toBeUndefined();
});

test('shows why sign-in failed', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/login');
  for (const failure of [
    { status: 401, message: 'Invalid username, email or password' },
    { status: 423, message: 'Account locked after too many failed login attempts.' },
    { status: 429, message: 'Too many requests. Please try again later.' },
  ]) {
    api.fail('login', failure);
    await signIn(page);
    await expect(page.getByRole('alert')).toHaveText(failure.message);
  }
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
});

test('signs in with an email address', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/login');
  const email = page.getByLabel('Username or email');
  await email.fill(' ops.admin@example.com ');
  // Tab must skip the reset link, which is drawn between the two fields.
  await email.press('Tab');
  await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(homeHeading(page)).toBeVisible();
  expect(api.calls.login).toEqual([{ username: 'ops.admin@example.com', password: PASSWORD }]);
});

test('sends one request when the form is submitted twice', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/login');
  await page.getByLabel('Username').fill('ops.admin');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).dblclick();
  await expect(homeHeading(page)).toBeVisible();
  expect(api.calls.login).toHaveLength(1);
});

test('shows and hides the password', async ({ page }) => {
  await mockAuthApi(page);
  await page.goto('/login');
  const password = page.getByLabel('Password', { exact: true });
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password).toHaveAttribute('type', 'password');
});

test('asks for a new sign-in when the saved session has ended', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/login');
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();
  api.fail('refresh', { status: 401, message: 'Invalid or expired refresh token' });
  await page.reload();
  await expect(page.getByRole('status')).toContainText('Your session has ended');
});

test('keeps the session while the server is unavailable', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/login');
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();

  api.fail('refresh', { status: 500, message: 'Internal server error' });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'NEXTWAY can’t be reached' })).toBeVisible();

  api.fail('refresh', null);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(homeHeading(page)).toBeVisible();
});

test('changes the password and asks for a new sign-in', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/settings/change-password');
  await signIn(page);

  await page.getByLabel('Current password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel('Confirm new password', { exact: true }).fill('something else');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('The passwords do not match')).toBeVisible();

  await page.getByLabel('Confirm new password', { exact: true }).fill(NEW_PASSWORD);
  api.fail('change-password', { status: 401, message: 'Invalid current password' });
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('alert')).toHaveText('Invalid current password');

  api.fail('change-password', null);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('status')).toContainText('Password changed');
  await expect(page).toHaveURL('/login');
});

test('requests a reset link without revealing whether the account exists', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();

  api.fail('forgot-password', { status: 503, message: 'Password reset email is not configured' });
  await page.getByLabel('Email address').fill('someone@example.com');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('alert')).toContainText('Contact your administrator');

  api.fail('forgot-password', null);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText('If that email belongs to an active account');
});

test('resets the password from the emailed link', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto(`/reset-password?token=${RESET_TOKEN}`);
  // The token must not stay in the address bar.
  await expect(page).toHaveURL('/reset-password');

  await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel('Confirm new password', { exact: true }).fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(page.getByRole('status')).toContainText('Password reset');
  expect(api.calls['reset-password']).toEqual([{ token: RESET_TOKEN, newPassword: NEW_PASSWORD }]);
});

test('explains an incomplete reset link', async ({ page }) => {
  await page.goto('/reset-password?token=short');
  await expect(page.getByRole('alert')).toContainText('This reset link is incomplete');
});

test('shows a page for unknown addresses', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { name: 'No page at this address' })).toBeVisible();
});

test('works with reduced motion on a small screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 640 });
  await mockAuthApi(page);
  await page.goto('/login');
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
