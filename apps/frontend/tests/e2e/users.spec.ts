import { expect, type Page, test } from '@playwright/test';
import { homeHeading, mockAuthApi, PASSWORD, reply, signIn } from './support/auth-api';

const PAGE_SIZE = 20;

function makeRole(code: string, name: string, isAdmin: boolean, permissions: string[]) {
  return { id: `role-${code}`, code, name, isSuperAdmin: permissions.includes('*'), isAdmin, permissions };
}

const SUB_ADMIN = makeRole('SUB_ADMIN', 'Sub Admin', true, ['users:read']);
const DELIVERY_USER = makeRole('DELIVERY_USER', 'Delivery User', false, ['deliveries:read']);
const ROLES = [
  makeRole('ACCOUNT_ADMIN', 'Account Admin', true, ['account:read']),
  DELIVERY_USER,
  SUB_ADMIN,
  makeRole('SUPER_ADMIN', 'Super Admin', true, ['*']),
];

interface MockUser {
  id: string;
  isAdmin: boolean;
  [field: string]: unknown;
}

function makeUser(id: string, firstName: string, role = SUB_ADMIN): MockUser {
  return {
    id,
    employeeCode: `NW-${id}`,
    username: `${firstName.toLowerCase()}.k`,
    firstName,
    lastName: 'Khan',
    mobileCountryCode: '+971',
    mobileNumber: '500000001',
    email: `${firstName.toLowerCase()}@example.com`,
    address: 'Dubai Marina',
    status: 'ACTIVE',
    createdAt: '2026-12-15T10:00:00.000Z',
    lastLoginAt: null,
    roles: [role],
    permissions: ['users:read', 'users:assign-role', 'deliveries:read'],
    isAdmin: role.isAdmin,
  };
}

const makeAdmins = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    makeUser(String(index + 1), index === 0 ? 'Sara' : `Admin${index + 1}`),
  );

interface ListPayload {
  type: 'users' | 'admins';
  pagination: { page: number; pageSize: number };
  search: string;
}

/** Answers `/api/admin` from memory. `requests` lists every change, such as `DELETE /users/1`. */
async function mockAdminApi(page: Page, initialUsers: MockUser[]) {
  let users = initialUsers;
  const requests: { call: string; body: unknown }[] = [];
  const lists: ListPayload[] = [];
  let refusal: string | null = null;

  await page.route('**/api/admin/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api/admin', '');
    const [, section, id] = path.split('/');
    const method = request.method();
    if (method === 'POST' && path === '/users/list') {
      const payload = request.postDataJSON() as ListPayload;
      lists.push(payload);
      const { page: pageNumber, pageSize } = payload.pagination;
      const listed = users.filter(
        ({ isAdmin, employeeCode, firstName, lastName, email }) =>
          isAdmin === (payload.type === 'admins') &&
          `${employeeCode} ${firstName} ${lastName} ${email}`
            .toLowerCase()
            .includes(payload.search.toLowerCase()),
      );
      return reply(route, 200, 'OK', {
        items: listed.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
        page: pageNumber,
        pageSize,
        total: listed.length,
      });
    }
    const body = request.postDataJSON() as Record<string, unknown> | null;
    if (method !== 'GET') {
      requests.push({ call: `${method} ${path}`, body });
      if (refusal) {
        return reply(route, 409, refusal, null);
      }
    }
    if (section === 'roles') {
      return reply(route, 200, 'OK', ROLES);
    }
    if (id === 'assignable-permissions') {
      return reply(route, 200, 'OK', [
        { name: 'admins:create', description: 'Create sub-admins.', isDefault: false },
        { name: 'users:read', description: 'Read user profiles.', isDefault: true },
      ]);
    }
    if (method === 'POST' && !id) {
      const role = ROLES.find(({ code }) => code === body?.role);
      const user = { ...makeUser('new', 'New', role), ...body };
      users = [user, ...users];
      return reply(route, 201, 'OK', user);
    }
    if (method === 'DELETE') {
      users = users.filter((user) => user.id !== id);
      return reply(route, 200, 'OK', null);
    }
    if (method === 'PATCH') {
      users = users.map((user) => (user.id === id ? { ...user, ...body } : user));
    }
    const user = users.find((candidate) => candidate.id === id);
    return user
      ? reply(route, 200, 'OK', user)
      : reply(route, 400, 'Validation failed (uuid is expected)', null);
  });
  return {
    requests,
    /** The payload of every list request, in order. */
    lists,
    refuseChanges: (message: string) => {
      refusal = message;
    },
  };
}

const mainMenu = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Users' });
const adminList = (page: Page) => page.getByRole('table', { name: 'Admins' });
const userList = (page: Page) => page.getByRole('table', { name: 'Users' });
const roleOptions = (page: Page) => page.getByLabel('Role type').getByRole('option');

async function openUsers(page: Page): Promise<void> {
  await page.goto('/login');
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();
  await mainMenu(page).getByRole('link', { name: 'Users' }).click();
  await expect(page).toHaveURL('/users');
}

async function openAdmins(page: Page): Promise<void> {
  await openUsers(page);
  await tabs(page).getByRole('link', { name: 'Admins' }).click();
  await expect(page).toHaveURL('/users/admins');
}

async function fillNewUser(page: Page, role: string): Promise<void> {
  await page.getByLabel('Role type').selectOption({ label: role });
  await page.getByLabel('First name').fill('Omar');
  await page.getByLabel('Last name').fill('Ali');
  await page.getByLabel('Username').fill('omar.ali');
  await page.getByLabel('First password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Mobile number').fill('050 123 4567');
  await page.getByLabel('Email').fill('omar@example.com');
  await page.getByLabel('Address').fill('Dubai');
}

const NEW_PROFILE = {
  firstName: 'Omar',
  lastName: 'Ali',
  username: 'omar.ali',
  password: PASSWORD,
  mobileCountryCode: '+971',
  mobileNumber: '501234567',
  email: 'omar@example.com',
  address: 'Dubai',
};

test('switches between the users and admins tabs', async ({ page }) => {
  await mockAuthApi(page, ['users:read']);
  await mockAdminApi(page, [makeUser('1', 'Sara')]);
  await openAdmins(page);
  const row = adminList(page).getByRole('row', { name: 'Sara Khan' });
  for (const text of ['NW-1', '+971 500000001', 'sara@example.com', 'Sub Admin', 'Active', '2026']) {
    await expect(row.getByRole('cell', { name: text }).first()).toBeVisible();
  }

  await tabs(page).getByRole('link', { name: 'Users' }).click();
  await expect(page).toHaveURL('/users');
  await expect(userList(page).getByText('No users found')).toBeVisible();
  await expect(tabs(page).locator('[aria-current=page]')).toHaveText('Users');
});

test('creates a sub-admin with chosen permissions', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  const api = await mockAdminApi(page, makeAdmins(1));
  await openAdmins(page);
  await page.getByRole('link', { name: 'Create user' }).click();

  await page.getByRole('button', { name: 'Create user' }).click();
  await expect(page.getByText('Enter a first name')).toBeVisible();
  await expect(page.getByLabel('Role type')).toBeFocused();
  expect(api.requests).toEqual([]);

  await expect(page.getByLabel('Read user profiles')).toBeHidden();
  await fillNewUser(page, 'Sub Admin');
  await expect(page.getByLabel('Read user profiles')).toBeChecked();
  await page.getByLabel('Read user profiles').uncheck();
  await page.getByLabel('Create sub-admins').check();
  await page.getByRole('button', { name: 'Create user' }).click();

  await expect(page).toHaveURL('/users/admins');
  await expect(adminList(page).getByText('Omar Ali')).toBeVisible();
  // The new row is enough; there is no message above the list.
  await expect(page.getByRole('status')).toHaveCount(0);
  expect(api.requests).toEqual([
    {
      call: 'POST /users',
      body: { ...NEW_PROFILE, role: 'SUB_ADMIN', permissionNames: ['admins:create'] },
    },
  ]);
});

test('creates a delivery user, who appears on the Users tab', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  const api = await mockAdminApi(page, []);
  await openUsers(page);
  await page.getByRole('link', { name: 'Create user' }).click();
  // Nobody can create another super-admin.
  await expect(roleOptions(page)).toHaveText([
    'Choose a role type',
    'Account Admin',
    'Delivery User',
    'Sub Admin',
  ]);
  await fillNewUser(page, 'Delivery User');
  await expect(page.getByLabel('Read user profiles')).toBeHidden();
  await page.getByRole('button', { name: 'Create user' }).click();

  await expect(page).toHaveURL('/users');
  await expect(userList(page).getByText('Omar Ali')).toBeVisible();
  expect(api.requests).toEqual([
    { call: 'POST /users', body: { ...NEW_PROFILE, role: 'DELIVERY_USER' } },
  ]);
});

test('creates an account admin, who appears on the Admins tab', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  await mockAdminApi(page, []);
  await openUsers(page);
  await page.getByRole('link', { name: 'Create user' }).click();
  await fillNewUser(page, 'Account Admin');
  // The country code has its own list, so it does not belong in the number.
  await page.getByLabel('Mobile number').fill('+966 50 123 4567');
  await page.getByRole('button', { name: 'Create user' }).click();
  await expect(page.getByText('Enter 9 digits for United Arab Emirates')).toBeVisible();
  const countryCode = page.getByRole('combobox', { name: 'Country code' });
  await expect(countryCode).toHaveText('+971');
  await countryCode.click();
  await page.getByRole('option', { name: 'Oman' }).click();
  await expect(countryCode).toHaveText('+968');
  await expect(page.getByText('Enter 9 digits')).toBeHidden();
  await page.getByLabel('Mobile number').fill('9212 3456');
  await page.getByRole('button', { name: 'Create user' }).click();
  await expect(page).toHaveURL('/users/admins');
  await expect(adminList(page).getByText('Omar Ali')).toBeVisible();
  await expect(adminList(page).getByText('+968 92123456')).toBeVisible();
});

test('checks the length of a mobile number for each country', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  const api = await mockAdminApi(page, []);
  await openUsers(page);
  await page.getByRole('link', { name: 'Create user' }).click();
  const countryCode = page.getByRole('combobox', { name: 'Country code' });
  const number = page.getByLabel('Mobile number');
  for (const [country, digits] of [
    ['United Arab Emirates', 9],
    ['Saudi Arabia', 9],
    ['Oman', 8],
    ['Qatar', 8],
    ['Bahrain', 8],
    ['Kuwait', 8],
  ] as const) {
    await countryCode.click();
    await page.getByRole('option', { name: country }).click();
    const error = page.getByText(`Enter ${digits} digits for ${country}`);
    for (const [length, isRefused] of [
      [digits - 1, true],
      [digits, false],
      [digits + 1, true],
    ] as const) {
      await number.fill('5'.repeat(length));
      // The other fields are empty, so nothing is sent.
      await page.getByRole('button', { name: 'Create user' }).click();
      await expect(page.getByText('Enter a first name')).toBeVisible();
      await expect(error).toBeVisible({ visible: isRefused });
    }
  }
  // The first 0 and spaces do not count.
  await number.fill('05000 1234');
  await page.getByRole('button', { name: 'Create user' }).click();
  await expect(page.getByText('Enter 8 digits')).toBeHidden();
  expect(api.requests).toEqual([]);
});

test('keeps the form when the username is taken', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  const api = await mockAdminApi(page, []);
  await openAdmins(page);
  await expect(adminList(page).getByText('No admins found')).toBeVisible();
  await page.getByRole('link', { name: 'Create user' }).click();
  api.refuseChanges('A user with the supplied unique field already exists');
  await fillNewUser(page, 'Sub Admin');
  await page.getByRole('button', { name: 'Create user' }).click();
  await expect(page.getByRole('alert')).toContainText('already exists');
  await expect(page.getByLabel('Username')).toHaveValue('omar.ali');
});

test('shows the details of an admin, then edits and deactivates them', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  const api = await mockAdminApi(page, makeAdmins(2));
  await openAdmins(page);

  await adminList(page).getByRole('link', { name: 'NW-1' }).click();
  await expect(page).toHaveURL('/users/1');
  await expect(page.getByRole('heading', { name: 'Sara Khan' })).toBeVisible();
  for (const text of ['sara.k', '+971 500000001', 'sara@example.com', 'Dubai Marina', 'Never']) {
    await expect(page.getByRole('definition').filter({ hasText: text }).first()).toBeVisible();
  }
  await expect(page.getByText('read, assign role')).toBeVisible();

  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('First name')).toHaveValue('Sara');
  await page.getByLabel('Last name').fill('Malik');
  await page.getByLabel('Create sub-admins').check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL('/users/1');
  await expect(page.getByRole('heading', { name: 'Sara Malik' })).toBeVisible();

  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Deactivate' }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Deactivate' }).click();
  await dialog.getByRole('button', { name: 'Deactivate' }).click();
  await expect(page.getByText('Inactive', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Activate', exact: true }).click();
  await expect(page.getByText('Active', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Delete' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL('/users/admins');
  await expect(adminList(page).getByRole('rowheader')).toHaveText(['Admin2 Khan']);

  expect(api.requests.map(({ call }) => call)).toEqual([
    'PATCH /users/1',
    'POST /users/1/permissions',
    'PATCH /users/1',
    'PATCH /users/1',
    'DELETE /users/1',
  ]);
  expect(api.requests[1]?.body).toEqual({ permissionNames: ['users:read', 'admins:create'] });
});

test('edits and deletes from the icons in a row', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  const api = await mockAdminApi(page, [makeUser('d1', 'Driver', DELIVERY_USER)]);
  await openUsers(page);

  await page.getByRole('link', { name: 'Edit Driver Khan' }).click();
  await expect(page.getByLabel('First name')).toHaveValue('Driver');
  await expect(page.getByLabel('Read user profiles')).toBeHidden();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL('/users');

  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Delete Driver Khan' }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(userList(page).getByText('Driver Khan')).toBeVisible();
  await page.getByRole('button', { name: 'Delete Driver Khan' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(userList(page).getByText('No users found')).toBeVisible();
  expect(api.requests.map(({ call }) => call)).toEqual(['PATCH /users/d1', 'DELETE /users/d1']);
});

test('an address that is not a page says so and leads back to the users', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  await mockAdminApi(page, makeAdmins(1));
  await openAdmins(page);
  for (const address of ['/users/report', '/users/report/edit']) {
    await page.goto(address);
    await expect(page.getByRole('heading', { name: 'No page at this address' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeHidden();
    await expect(page).toHaveTitle(/Page not found/);
  }
  await page.getByRole('link', { name: 'Go to users' }).click();
  await expect(page).toHaveURL('/users');

  // Any other unknown address.
  await page.goto('/report');
  await expect(page.getByRole('heading', { name: 'No page at this address' })).toBeVisible();
});

test('cancelling a form returns to the page that opened it', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  const api = await mockAdminApi(page, makeAdmins(21));
  await openAdmins(page);
  const cancel = page.getByRole('link', { name: 'Cancel' });

  await page.getByRole('link', { name: 'Create user' }).click();
  await cancel.click();
  await expect(page).toHaveURL('/users/admins');

  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('link', { name: 'Edit Admin21 Khan' }).click();
  await cancel.click();
  await expect(page).toHaveURL('/users/admins?page=2');

  await adminList(page).getByRole('link', { name: 'Admin21 Khan', exact: true }).click();
  await page.getByRole('link', { name: 'Edit' }).click();
  await cancel.click();
  await expect(page).toHaveURL('/users/21');

  // Opened directly, there is nothing to return to but the list.
  await page.goto('/users/21/edit');
  await cancel.click();
  await expect(page).toHaveURL('/users/admins');
  expect(api.requests).toEqual([]);
});

test('searches the list and keeps the search while editing', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  const api = await mockAdminApi(page, makeAdmins(21));
  await openAdmins(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL('/users/admins?page=2');

  const search = page.getByRole('searchbox', { name: 'Search admins' });
  await search.pressSequentially('sara khan');
  await expect(adminList(page).getByRole('rowheader')).toHaveText(['Sara Khan']);
  await expect(page).toHaveURL('/users/admins?search=sara+khan');
  await expect(page.getByText('Page 1 of 1 (1 admin)')).toBeVisible();
  // One request for the finished text, not one for each letter.
  expect(api.lists.filter(({ search: text }) => text).length).toBeLessThan(4);
  expect(api.lists.at(-1)).toEqual({
    type: 'admins',
    pagination: { page: 1, pageSize: 20 },
    search: 'sara khan',
  });

  await page.getByRole('link', { name: 'Edit Sara Khan' }).click();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(search).toHaveValue('sara khan');
  await expect(adminList(page).getByRole('rowheader')).toHaveCount(1);

  await search.fill('nobody');
  await search.press('Enter');
  await expect(adminList(page).getByText('No admins found for “nobody”')).toBeVisible();
  await expect(page.getByText('Page 1 of 1 (0 admins)')).toBeVisible();

  // The tab link clears the search.
  await tabs(page).getByRole('link', { name: 'Admins' }).click();
  await expect(search).toHaveValue('');
  await expect(adminList(page).getByRole('rowheader')).toHaveCount(20);
});

test('keeps the table height and the page summary in view', async ({ page }) => {
  // Positions are compared, so nothing may still be sliding in.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockAuthApi(page, ['*']);
  await mockAdminApi(page, [...makeAdmins(21), makeUser('d1', 'Driver', DELIVERY_USER)]);
  await openUsers(page);
  const pages = page.getByRole('navigation', { name: 'Pages' });
  await expect(page.getByText('Page 1 of 1 (1 user)')).toBeVisible();
  await expect(pages.getByRole('button', { name: 'Next' })).toBeDisabled();
  await expect(pages).toBeInViewport({ ratio: 1 });
  const top = (await pages.boundingBox())?.y;

  await tabs(page).getByRole('link', { name: 'Admins' }).click();
  await expect(adminList(page).getByRole('rowheader')).toHaveCount(20);
  await expect(pages).toBeInViewport({ ratio: 1 });
  expect((await pages.boundingBox())?.y).toBe(top);
  // Only the rows scroll, not the page around them.
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
  ).toBeLessThanOrEqual(0);

  await expect(pages.locator('[aria-current=page]')).toHaveText('1');
  await pages.getByRole('button', { name: 'Page 2' }).click();
  await expect(page).toHaveURL('/users/admins?page=2');
  await expect(pages.locator('[aria-current=page]')).toHaveText('2');
});

test('stays a table in a narrow window, with the actions in view', async ({ page }) => {
  // Such as a laptop with the developer tools open beside the page.
  await page.setViewportSize({ width: 890, height: 900 });
  await mockAuthApi(page, ['*']);
  const [sara, other] = makeAdmins(2);
  await mockAdminApi(page, [{ ...sara!, mobileNumber: '500000986' }, other!]);
  await openAdmins(page);
  await expect(adminList(page).getByRole('columnheader', { name: 'Code' })).toBeVisible();
  // The country code and the number fit without being cut off.
  const mobile = adminList(page).getByRole('cell', { name: '+971 500000986' });
  expect(await mobile.evaluate((cell) => cell.scrollWidth - cell.clientWidth)).toBe(0);
  await expect(page.getByRole('link', { name: 'Edit Sara Khan' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Delete Sara Khan' })).toBeInViewport({ ratio: 1 });
  // The table scrolls sideways, not the page.
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});

test('shows 20 admins per page', async ({ page }) => {
  await mockAuthApi(page, ['*']);
  await mockAdminApi(page, makeAdmins(21));
  await openAdmins(page);
  await expect(adminList(page).getByRole('rowheader')).toHaveCount(20);
  await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled();

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL('/users/admins?page=2');
  await expect(page.getByText('Page 2 of 2 (21 admins)')).toBeVisible();
  await expect(adminList(page).getByRole('rowheader')).toHaveCount(1);

  // Deleting the only admin on the last page goes back a page.
  await page.getByRole('button', { name: 'Delete Admin21 Khan' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL('/users/admins');
  await expect(adminList(page).getByRole('rowheader')).toHaveCount(20);
});

test('shows only what the permissions allow', async ({ page }) => {
  await mockAuthApi(page, ['users:read']);
  await mockAdminApi(page, makeAdmins(1));
  await openAdmins(page);
  await expect(adminList(page).getByText('Sara Khan')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Create user' })).toBeHidden();
  await expect(page.getByRole('columnheader', { name: 'Actions' })).toBeHidden();

  await adminList(page).getByRole('link', { name: 'Sara Khan' }).click();
  await expect(page.getByRole('heading', { name: 'Sara Khan' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Delete' })).toBeHidden();

  await page.goto('/users/new');
  await expect(page.getByRole('alert')).toContainText('You can’t create users');
});

test('lets a sub-admin manage delivery users but not admins', async ({ page }) => {
  await mockAuthApi(page, [
    'users:read',
    'users:create',
    'users:update',
    'users:delete',
    'users:assign-role',
    'roles:read',
    'deliveries:read',
  ]);
  await mockAdminApi(page, [makeUser('1', 'Sara'), makeUser('d1', 'Driver', DELIVERY_USER)]);
  await openUsers(page);
  await expect(page.getByRole('link', { name: 'Edit Driver Khan' })).toBeVisible();
  await tabs(page).getByRole('link', { name: 'Admins' }).click();
  await expect(adminList(page).getByText('Sara Khan')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit Sara Khan' })).toBeHidden();

  await page.getByRole('link', { name: 'Create user' }).click();
  await expect(roleOptions(page)).toHaveText(['Choose a role type', 'Delivery User']);
});

test('lets a sub-admin with the permission create sub-admins', async ({ page }) => {
  await mockAuthApi(page, ['users:read', 'users:create', 'admins:create']);
  await mockAdminApi(page, []);
  await openUsers(page);
  await page.getByRole('link', { name: 'Create user' }).click();
  await expect(roleOptions(page)).toHaveText(['Choose a role type', 'Sub Admin']);
});

test('hides Users from people without access', async ({ page }) => {
  await mockAuthApi(page, ['deliveries:read']);
  await page.goto('/login');
  await signIn(page);
  await expect(page.getByText('Ops Admin')).toBeVisible();
  await expect(mainMenu(page).getByRole('link', { name: 'Users' })).toBeHidden();
});

test('fits the list, details, and form on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await mockAuthApi(page, ['*']);
  await mockAdminApi(page, makeAdmins(21));
  await openAdmins(page);
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await expect(adminList(page).getByRole('columnheader', { name: 'Code' })).toBeInViewport();
  await expect(page.getByRole('link', { name: 'Edit Sara Khan' })).toBeInViewport({ ratio: 1 });
  // The table scrolls sideways to the last columns; the page itself does not.
  const created = adminList(page).getByRole('columnheader', { name: 'Created' });
  await expect(created).not.toBeInViewport();
  await adminList(page).hover();
  await page.mouse.wheel(1000, 0);
  await expect(created).toBeInViewport();
  expect(await overflow()).toBe(0);
  await adminList(page).getByRole('link', { name: 'Sara Khan', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sara Khan' })).toBeVisible();
  expect(await overflow()).toBe(0);
  await page.getByRole('link', { name: 'All admins' }).click();
  await page.getByRole('link', { name: 'Create user' }).click();
  await expect(page.getByLabel('Address')).toBeVisible();
  expect(await overflow()).toBe(0);
});
