import { expect, type Page, test } from '@playwright/test';
import { homeHeading, mockAuthApi, signIn } from './support/auth-api';

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const edge = (page: Page) => page.getByRole('separator', { name: 'Menu width' });
const navbar = (page: Page) => page.getByRole('banner');

async function openHome(page: Page): Promise<void> {
  await page.goto('/login');
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();
}

async function dragEdgeTo(page: Page, x: number): Promise<void> {
  const box = await edge(page).boundingBox();
  if (!box) {
    throw new Error('The menu edge is not visible');
  }
  await page.mouse.move(box.x + box.width / 2, 300);
  await page.mouse.down();
  await page.mouse.move(x, 300, { steps: 5 });
  await page.mouse.up();
}

test('drags the menu wider, then to icons only, and remembers it', async ({ page }) => {
  await mockAuthApi(page);
  await openHome(page);
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '248');

  await dragEdgeTo(page, 320);
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '320');
  await dragEdgeTo(page, 900);
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '360');

  await dragEdgeTo(page, 90);
  await expect(edge(page)).toHaveAttribute('aria-valuetext', 'Icons only');
  // The icons still work and keep their names.
  const settings = menu(page).getByRole('link', { name: 'Settings' });
  expect((await settings.boundingBox())?.width).toBeLessThan(60);
  await settings.click();
  await expect(page).toHaveURL('/settings/passkeys');

  await page.reload();
  await expect(edge(page)).toHaveAttribute('aria-valuetext', 'Icons only');
  await page.getByRole('button', { name: 'Show the full menu' }).click();
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '360');
  await page.getByRole('button', { name: 'Show icons only' }).click();
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '76');
});

test('changes the menu width with the keyboard', async ({ page }) => {
  await mockAuthApi(page);
  await openHome(page);
  await edge(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '264');
  await page.keyboard.press('Home');
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '76');
  await page.keyboard.press('ArrowRight');
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '200');
  await page.keyboard.press('ArrowLeft');
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '76');
});

test('ignores a damaged saved width', async ({ page }) => {
  await mockAuthApi(page);
  await page.addInitScript(() => localStorage.setItem('nextway.sidebar', '{broken'));
  await openHome(page);
  await expect(edge(page)).toHaveAttribute('aria-valuenow', '248');
});

test('switches to dark mode and keeps it on the account', async ({ page }) => {
  const api = await mockAuthApi(page);
  await openHome(page);
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toBe('rgb(242, 245, 248)');

  await page.getByRole('button', { name: 'Use dark mode' }).click();
  await expect.poll(background).toBe('rgb(10, 22, 38)');
  await expect.poll(() => api.calls.me?.at(-1)).toEqual({ theme: 'DARK' });

  // Another browser has nothing saved, so the choice must come from the account.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('button', { name: 'Use light mode' })).toBeVisible();
  await expect.poll(background).toBe('rgb(10, 22, 38)');
});

test('goes back to the old mode when the choice cannot be saved', async ({ page }) => {
  const api = await mockAuthApi(page);
  await openHome(page);
  const useDark = page.getByRole('button', { name: 'Use dark mode' });
  await expect(useDark).toBeVisible();
  api.fail('me', { status: 500, message: 'Internal server error' });
  await useDark.click();
  await expect(page.getByRole('alert')).toContainText('could not be saved');
  await expect(useDark).toBeVisible();
});

test('shows the page name and the user’s name in the navbar', async ({ page }) => {
  await mockAuthApi(page);
  await openHome(page);
  await expect(navbar(page).getByText('Home', { exact: true })).toBeVisible();
  await expect(navbar(page).getByText('Ops Admin')).toBeVisible();

  await page.goto('/settings/change-password');
  await expect(navbar(page).getByText('Change password')).toBeVisible();
});

test('opens notifications from the menu, or from the navbar on a phone', async ({ page }) => {
  await mockAuthApi(page);
  await openHome(page);
  const inMenu = menu(page).getByRole('link', { name: 'Notifications' });
  const inNavbar = navbar(page).getByRole('link', { name: 'Notifications' });
  await expect(inNavbar).toBeHidden();
  await inMenu.click();
  await expect(page).toHaveURL('/notifications');
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await expect(page.getByText('No notifications yet')).toBeVisible();

  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  await expect(inMenu).toBeHidden();
  await inNavbar.click();
  await expect(page).toHaveURL('/notifications');
  await expect(navbar(page).getByText('Ops Admin')).toBeVisible();
});

test('keeps working when the name cannot be loaded', async ({ page }) => {
  const api = await mockAuthApi(page);
  api.fail('me', { status: 500, message: 'Internal server error' });
  await openHome(page);
  await expect(navbar(page).getByText('Refresh to see your name')).toBeVisible();
});

test('shows the logo, name, mode button, and bottom bar on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await mockAuthApi(page);
  // A choice made on a wide screen must not hide the bottom bar's labels.
  await page.addInitScript(() =>
    localStorage.setItem('nextway.sidebar', '{"isCollapsed":true,"fullWidth":248}'),
  );
  await openHome(page);
  await expect(navbar(page).getByRole('link', { name: 'NEXTWAY home' })).toBeVisible();
  await expect(navbar(page).getByText('Ops Admin')).toBeVisible();
  await expect(navbar(page).getByRole('button', { name: 'Use dark mode' })).toBeVisible();
  await expect(navbar(page).getByRole('button', { name: 'Sign out' })).toBeInViewport({ ratio: 1 });
  await expect(menu(page).getByRole('button', { name: 'Sign out' })).toBeHidden();
  await expect(edge(page)).toBeHidden();
  await expect(menu(page).getByText('Settings')).toBeInViewport({ ratio: 1 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
