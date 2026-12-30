/**
 * Takes the still pictures shown before, or instead of, the live city on the sign-in page. Run it
 * after changing how the city looks, with the dev server running: `node scripts/render-city-stills.mjs`.
 * It needs a computer with a graphics card.
 */
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const ASSETS = new URL('../src/features/city-scene/assets/', import.meta.url);
const STILLS = [
  { name: 'city-still-wide.webp', width: 1920, height: 1200, isLite: false },
  { name: 'city-still-tall.webp', width: 860, height: 1864, isLite: true },
];
const BLANK_PAGE = 'http://localhost:5173/city-still';

const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=metal', '--ignore-gpu-blocklist'],
});
for (const { name, width, height, isLite } of STILLS) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.route(BLANK_PAGE, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0"><div id="city" style="width:100vw;height:100vh"></div>',
    }),
  );
  await page.goto(BLANK_PAGE);
  await page.evaluate(async (lite) => {
    const { createCityScene } = await import('/src/features/city-scene/scene/create-city-scene.ts');
    const scene = await createCityScene({
      container: document.getElementById('city'),
      isLite: lite,
      signal: new AbortController().signal,
      onUnsupported: () => {},
    });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    scene.setPaused(true);
  }, isLite);
  const screenshot = (await page.screenshot()).toString('base64');
  const webp = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.72).split(',')[1];
  }, screenshot);
  await writeFile(new URL(name, ASSETS), Buffer.from(webp, 'base64'));
  await page.close();
}
await browser.close();
