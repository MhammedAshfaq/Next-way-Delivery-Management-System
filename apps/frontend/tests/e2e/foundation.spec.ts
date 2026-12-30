import { expect, test } from '@playwright/test';

test('reaches the API through the frontend server', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toMatchObject({ success: true, data: { status: 'ok' } });
});

test('exposes the health endpoint in OpenAPI', async ({ request }) => {
  const response = await request.get('http://127.0.0.1:3003/api/docs-json');
  expect(response.ok()).toBeTruthy();
  const document = await response.json();
  expect(document.paths['/api/health'].get).toBeDefined();
});
