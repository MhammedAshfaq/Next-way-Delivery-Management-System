import { expect, test, type Page } from '@playwright/test';
import { homeHeading, loginHeading, mockAuthApi, signIn } from './support/auth-api';

const SCENE_FILES = /create-city-scene|dubai-map|\/three/;

/**
 * Test browsers have no graphics card, which the app refuses by name. This hides the name and uses
 * a small window, which can be drawn in reasonable time. The app also gives up on slow drawing, so
 * its clock moves by `frameMs` per frame, however long a busy CI machine really takes.
 */
async function pretendGraphicsCard(page: Page, frameMs = 16): Promise<void> {
  await page.setViewportSize({ width: 360, height: 480 });
  await page.addInitScript((msPerFrame) => {
    const request = window.requestAnimationFrame.bind(window);
    let clock = 0;
    window.requestAnimationFrame = (callback) =>
      request(() => {
        clock += msPerFrame;
        callback(clock);
      });
    const UNMASKED_RENDERER = 0x9246;
    const original = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name: number): unknown {
      return name === UNMASKED_RENDERER ? 'Test graphics card' : original.call(this, name);
    };
  }, frameMs);
}

test('plays the live city, pauses it, and removes it after signing in', async ({ page, baseURL }) => {
  // Drawing without a graphics card can block the page for seconds, most of all on CI machines.
  test.slow();
  const expectSlowly = expect.configure({ timeout: 20_000 });
  const otherSites: string[] = [];
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(`${baseURL}/`)) {
      otherSites.push(request.url());
    }
  });
  await pretendGraphicsCard(page);
  await mockAuthApi(page);
  await page.goto('/login');
  // This waits for as long as the test may take.
  await page.getByRole('button', { name: 'Pause background animation' }).click();
  await expectSlowly(page.getByRole('button', { name: 'Play background animation' })).toBeVisible();
  await expect(page.getByTestId('live-city').locator('canvas')).toBeAttached();
  expect(otherSites).toEqual([]);

  await signIn(page);
  await expectSlowly(homeHeading(page)).toBeVisible();
  await expectSlowly(page.getByTestId('live-city')).toHaveCount(0);
});

test('goes back to the still picture when drawing is too slow', async ({ page }) => {
  test.slow();
  await pretendGraphicsCard(page, 200);
  await mockAuthApi(page);
  await page.goto('/login');
  const pause = page.getByRole('button', { name: 'Pause background animation' });
  await pause.waitFor();
  await expect(pause).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId('live-city').locator('canvas')).toHaveCount(0);
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();
});

test('signs in while the city cannot be loaded', async ({ page }) => {
  await pretendGraphicsCard(page);
  await mockAuthApi(page);
  await page.route(SCENE_FILES, (route) => route.abort());
  await page.goto('/login');
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible();
  await signIn(page);
  await expect(homeHeading(page)).toBeVisible();
  await expect(page.getByTestId('live-city')).toHaveCount(0);
});

for (const reason of ['the user prefers reduced motion', 'there is no graphics card']) {
  test(`shows only the still picture when ${reason}`, async ({ page }) => {
    const sceneRequests: string[] = [];
    page.on('request', (request) => {
      if (SCENE_FILES.test(request.url())) {
        sceneRequests.push(request.url());
      }
    });
    if (reason.includes('motion')) {
      await pretendGraphicsCard(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
    }
    await mockAuthApi(page);
    await page.goto('/login');
    await expect(loginHeading(page)).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(sceneRequests).toEqual([]);
    await expect(page.getByRole('button', { name: /background animation/ })).toHaveCount(0);
  });
}
