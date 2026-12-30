import { expect, type Page, test } from '@playwright/test';
import { homeHeading, loginHeading, mockAuthApi, signIn, signOut } from './support/auth-api';

const mainMenu = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const settingsMenu = (page: Page) => page.getByRole('navigation', { name: 'Settings' });

test('opens passkeys and change password from settings', async ({ page }) => {
  await mockAuthApi(page);
  await page.goto('/login');
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();

  await mainMenu(page).getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL('/settings/passkeys');
  await expect(page).toHaveTitle('Passkeys | NEXTWAY');
  await expect(page.getByRole('heading', { name: 'Add a passkey' })).toBeVisible();

  await settingsMenu(page).getByRole('link', { name: 'Change password' }).click();
  await expect(page).toHaveURL('/settings/change-password');
  await expect(page).toHaveTitle('Change password | NEXTWAY');
  await expect(page.getByLabel('Current password', { exact: true })).toBeVisible();
  await expect(mainMenu(page).getByRole('link', { name: 'Settings' })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await mainMenu(page).getByRole('link', { name: 'Home' }).click();
  await expect(homeHeading(page)).toBeVisible();
});

for (const name of ['passkeys', 'change-password']) {
  test(`opens settings from the old ${name} address`, async ({ page }) => {
    await mockAuthApi(page);
    await page.goto(`/account/${name}`);
    await signIn(page);
    await expect(page).toHaveURL(`/settings/${name}`);
  });
}

test('keeps the menu and the whole form reachable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await mockAuthApi(page);
  await page.goto('/settings/change-password');
  await signIn(page);

  const submit = page.getByRole('button', { name: 'Change password' });
  await expect(submit).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(mainMenu(page)).toBeInViewport({ ratio: 1 });
  const menuTop = (await mainMenu(page).boundingBox())?.y ?? 0;
  const button = await submit.boundingBox();
  expect(button && button.y + button.height).toBeLessThan(menuTop);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await signOut(page);
  await expect(loginHeading(page)).toBeVisible();
});

test('asks before signing out', async ({ page }) => {
  const api = await mockAuthApi(page);
  await page.goto('/settings/change-password');
  await signIn(page);
  const currentPassword = page.getByLabel('Current password', { exact: true });
  await currentPassword.fill('half finished');
  const menuButton = mainMenu(page).getByRole('button', { name: 'Sign out' });
  const dialog = page.getByRole('dialog', { name: 'Do you want to sign out?' });

  await menuButton.click();
  await expect(dialog.getByRole('button', { name: 'Stay signed in' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Stay signed in' }).click();
  await expect(dialog).toBeHidden();
  await expect(menuButton).toBeFocused();

  await menuButton.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(currentPassword).toHaveValue('half finished');
  expect(api.calls.logout).toBeUndefined();

  await signOut(page);
  await expect(loginHeading(page)).toBeVisible();
  expect(api.calls.logout).toHaveLength(1);
});
