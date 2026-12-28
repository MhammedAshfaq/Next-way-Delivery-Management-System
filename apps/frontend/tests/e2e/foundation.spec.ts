import { expect, test } from '@playwright/test';

test('shows the API connection status', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Application foundation' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('API connected');
});

test('reports an unavailable API', async ({ page }) => {
  await page.route('**/api/health', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('API unavailable');
});

test('exposes the health endpoint in OpenAPI', async ({ request }) => {
  const response = await request.get('http://127.0.0.1:3003/api/docs-json');
  expect(response.ok()).toBeTruthy();
  const document = await response.json();
  expect(document.paths['/api/health'].get).toBeDefined();
});
