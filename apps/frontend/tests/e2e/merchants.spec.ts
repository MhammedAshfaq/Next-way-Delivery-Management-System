import { expect, type Page, test } from '@playwright/test';
import { homeHeading, mockAuthApi, reply, signIn } from './support/auth-api';

interface MockMerchant {
  id: string;
  name: string;
  merchantCode: string;
  [field: string]: unknown;
}

const makeMerchant = (index: number, name: string): MockMerchant => ({
  id: String(index),
  merchantCode: `MER-00${1000 + index}`,
  name,
  phoneCountryCode: '+971',
  phoneNumber: '501234567',
  address: 'Warehouse 4, 19B Street, Al Quoz, Dubai',
  country: 'AE',
  taxNumber: '100123456700003',
  autoAdjust: false,
  createdAt: '2026-12-15T10:00:00.000Z',
});

const makeMerchants = (count: number) =>
  Array.from({ length: count }, (_, index) => makeMerchant(index + 1, `Merchant ${index + 1}`));

/** Answers `/api/admin/merchants` from memory. `requests` lists every change. */
async function mockMerchantsApi(page: Page, initial: MockMerchant[]) {
  let merchants = initial;
  const requests: { call: string; body: unknown }[] = [];
  let refusal: string | null = null;

  await page.route('**/api/admin/merchants**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api/admin', '');
    const id = path.split('/')[2];
    const method = request.method();
    const body = request.postDataJSON() as Record<string, unknown> | null;
    if (id === 'list') {
      const { pagination, search } = body as {
        pagination: { page: number; pageSize: number };
        search: string;
      };
      const found = merchants.filter(({ merchantCode, name }) =>
        `${merchantCode} ${name}`.toLowerCase().includes(search.toLowerCase()),
      );
      const start = (pagination.page - 1) * pagination.pageSize;
      return reply(route, 200, 'OK', {
        ...pagination,
        items: found.slice(start, start + pagination.pageSize),
        total: found.length,
      });
    }
    if (method !== 'GET') {
      requests.push({ call: `${method} ${path}`, body });
      if (refusal) {
        return reply(route, 400, refusal, null);
      }
    }
    if (method === 'POST') {
      const merchant = { ...makeMerchant(99, 'New'), ...body };
      merchants = [merchant, ...merchants];
      return reply(route, 201, 'OK', merchant);
    }
    if (method === 'DELETE') {
      merchants = merchants.filter((merchant) => merchant.id !== id);
      return reply(route, 200, 'OK', null);
    }
    if (method === 'PATCH') {
      merchants = merchants.map((merchant) =>
        merchant.id === id ? { ...merchant, ...body } : merchant,
      );
    }
    const merchant = merchants.find((candidate) => candidate.id === id);
    return merchant
      ? reply(route, 200, 'OK', merchant)
      : reply(route, 404, 'Merchant not found', null);
  });
  return {
    requests,
    refuseChanges: (message: string | null) => {
      refusal = message;
    },
  };
}

const ALL = ['merchants:read', 'merchants:create', 'merchants:update', 'merchants:delete'];
const mainMenu = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const list = (page: Page) => page.getByRole('table', { name: 'Merchants' });
const save = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function openMerchants(page: Page): Promise<void> {
  await page.goto('/login');
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();
  await mainMenu(page).getByRole('link', { name: 'Merchants' }).click();
  await expect(page).toHaveURL('/merchants');
}

test('lists merchants, 20 per page, and searches by code or name', async ({ page }) => {
  await mockAuthApi(page, ALL);
  await mockMerchantsApi(page, [...makeMerchants(20), makeMerchant(21, 'Al Quoz Trading')]);
  await openMerchants(page);
  await expect(list(page).getByRole('rowheader')).toHaveCount(20);
  const row = list(page).getByRole('row', { name: 'MER-001001' });
  for (const text of ['Merchant 1', '+971 501234567', 'Al Quoz, Dubai', 'Disabled']) {
    await expect(row.getByText(text)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL('/merchants?page=2');
  await expect(page.getByText('Page 2 of 2 (21 merchants)')).toBeVisible();

  const search = page.getByRole('searchbox', { name: 'Search merchants' });
  await search.fill('quoz');
  await expect(list(page).getByRole('rowheader')).toHaveText(['Al Quoz Trading']);
  await expect(page).toHaveURL('/merchants?search=quoz');
  await search.fill('MER-001003');
  await expect(list(page).getByRole('rowheader')).toHaveText(['Merchant 3']);
  await search.fill('nobody');
  await expect(list(page).getByText('No merchants found for “nobody”')).toBeVisible();
});

test('creates a merchant, with the tax number of its country', async ({ page }) => {
  await mockAuthApi(page, ALL);
  const api = await mockMerchantsApi(page, []);
  await openMerchants(page);
  await page.getByRole('link', { name: 'Create merchant' }).click();

  await save(page, 'Create merchant').click();
  await expect(page.getByText('Enter the merchant name')).toBeVisible();
  await expect(page.getByLabel('Merchant name')).toBeFocused();
  expect(api.requests).toEqual([]);

  await page.getByLabel('Merchant name').fill('Al Quoz Trading');
  // One digit short for a mobile, and landlines do not start with 5.
  await page.getByLabel('Phone', { exact: true }).fill('050 123 456');
  await page.getByLabel('Address').fill('Al Quoz, Dubai');
  await page.getByLabel('TRN').fill('12345');
  await save(page, 'Create merchant').click();
  await expect(page.getByText('The TRN must be 15 digits')).toBeVisible();
  const phoneError = page.getByText('Enter 9 digits for a mobile or 8 for a landline');
  await expect(phoneError).toBeVisible();
  await page.getByLabel('Phone', { exact: true }).fill('04 123 4567');
  await save(page, 'Create merchant').click();
  await expect(page.getByText('The TRN must be 15 digits')).toBeVisible();
  await expect(phoneError).toBeHidden();
  expect(api.requests).toEqual([]);

  // By keyboard only: Escape changes nothing, a letter jumps, and Enter chooses.
  const country = page.getByRole('combobox', { name: 'Country: ' });
  await country.press('ArrowDown');
  await expect(page.getByRole('option')).toHaveCount(6);
  await expect(page.getByRole('option', { selected: true })).toContainText('United Arab Emirates');
  // It opens upwards near the bottom, so the page does not grow.
  await expect(page.getByRole('option').first()).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
  ).toBeLessThanOrEqual(0);
  await country.press('End');
  await country.press('Escape');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(country).toHaveText('United Arab Emirates');
  // A mouse resting where the list opens does not take the highlight.
  const box = await country.boundingBox();
  await page.mouse.move((box?.x ?? 0) + 60, (box?.y ?? 0) - 80);
  await country.press('Enter');
  await country.press('s');
  await country.press('Enter');
  await expect(country).toHaveText('Saudi Arabia');
  await expect(page.getByText('TRN')).toBeHidden();

  // Leaving the open list closes it.
  const countryCode = page.getByRole('combobox', { name: 'Country code' });
  await countryCode.click();
  await page.getByLabel('Merchant name').click();
  await expect(page.getByRole('listbox')).toBeHidden();
  await countryCode.click();
  await page.getByRole('option', { name: 'Kuwait' }).click();
  await page.getByLabel('Phone', { exact: true }).fill('5000 1234');
  await page.getByLabel('VAT number').fill('3000 0000 0000 003');
  await page.getByLabel('Auto adjust').check();
  await save(page, 'Create merchant').click();

  await expect(page).toHaveURL('/merchants');
  await expect(list(page).getByRole('rowheader')).toHaveText(['Al Quoz Trading']);
  await expect(list(page).getByText('Enabled')).toBeVisible();
  expect(api.requests).toEqual([
    {
      call: 'POST /merchants',
      body: {
        name: 'Al Quoz Trading',
        phoneCountryCode: '+965',
        phoneNumber: '50001234',
        address: 'Al Quoz, Dubai',
        country: 'SA',
        taxNumber: '300000000000003',
        autoAdjust: true,
      },
    },
  ]);
});

test('shows the details of a merchant, then edits and deletes it', async ({ page }) => {
  await mockAuthApi(page, ALL);
  const api = await mockMerchantsApi(page, makeMerchants(2));
  await openMerchants(page);
  await list(page).getByRole('link', { name: 'Merchant 1', exact: true }).click();
  await expect(page).toHaveURL('/merchants/1');
  for (const text of ['+971 501234567', 'United Arab Emirates', '100123456700003', 'Disabled']) {
    await expect(page.getByRole('definition').filter({ hasText: text })).toBeVisible();
  }

  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('TRN')).toHaveValue('100123456700003');
  await page.getByLabel('Merchant name').fill('Renamed');
  await page.getByLabel('TRN').fill('');
  await page.getByLabel('Auto adjust').check();
  api.refuseChanges('Something was refused');
  await save(page, 'Save changes').click();
  await expect(page.getByRole('alert')).toContainText('Something was refused');
  await expect(page.getByLabel('Merchant name')).toHaveValue('Renamed');
  api.refuseChanges(null);
  await save(page, 'Save changes').click();
  await expect(page).toHaveURL('/merchants/1');
  await expect(page.getByRole('heading', { name: 'Renamed' })).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: 'Enabled' })).toBeVisible();
  expect(api.requests.at(-1)?.body).toMatchObject({ taxNumber: null, country: 'AE' });

  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Delete' }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL('/merchants');
  await expect(list(page).getByRole('rowheader')).toHaveText(['Merchant 2']);
});

test('edits and deletes from the icons in a row', async ({ page }) => {
  await mockAuthApi(page, ALL);
  await mockMerchantsApi(page, makeMerchants(21));
  await openMerchants(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('link', { name: 'Edit Merchant 21' }).click();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/merchants?page=2');

  // Deleting the only merchant on the last page goes back a page.
  await page.getByRole('button', { name: 'Delete Merchant 21' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL('/merchants');
  await expect(list(page).getByRole('rowheader')).toHaveCount(20);
});

test('shows only what the permissions allow', async ({ page }) => {
  await mockAuthApi(page, ['merchants:read']);
  await mockMerchantsApi(page, makeMerchants(1));
  await openMerchants(page);
  await expect(list(page).getByText('Merchant 1')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Create merchant' })).toBeHidden();
  await expect(page.getByRole('columnheader', { name: 'Actions' })).toBeHidden();
  await page.getByRole('link', { name: 'MER-001001' }).click();
  await expect(page.getByRole('heading', { name: 'Merchant 1' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Delete' })).toBeHidden();
});

test('hides Merchants from people without access', async ({ page }) => {
  await mockAuthApi(page, ['users:read']);
  await page.goto('/login');
  await signIn(page);
  await expect(mainMenu(page).getByRole('link', { name: 'Users' })).toBeVisible();
  await expect(mainMenu(page).getByRole('link', { name: 'Merchants' })).toBeHidden();
});

test('says when a merchant does not exist', async ({ page }) => {
  await mockAuthApi(page, ALL);
  await mockMerchantsApi(page, []);
  await openMerchants(page);
  for (const address of ['/merchants/report', '/merchants/report/edit']) {
    await page.goto(address);
    await expect(page.getByRole('heading', { name: 'No page at this address' })).toBeVisible();
  }
  await page.getByRole('link', { name: 'Go to merchants' }).click();
  await expect(page).toHaveURL('/merchants');
});

test('fits the list, details, and form on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await mockAuthApi(page, ['*']);
  await mockMerchantsApi(page, makeMerchants(3));
  await openMerchants(page);
  await expect(list(page).getByRole('rowheader')).toHaveCount(3);
  for (const address of ['/merchants', '/merchants/1', '/merchants/new', '/merchants/1/edit']) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    // Only the table scrolls sideways, not the page.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
  }

  // The whole list can be seen above the bottom menu.
  await page.getByRole('combobox', { name: 'Country: ' }).click();
  await expect(page.getByRole('option').last()).toBeInViewport({ ratio: 1 });
  await page.getByRole('option').last().click();
  await expect(page.getByLabel('Tax number')).toBeVisible();
});
