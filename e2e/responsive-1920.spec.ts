import { expect, test } from '@playwright/test';
import { canvasSvg, expectNothingOverCanvas, openApp, openMotion, setTheme } from './helpers.js';

test('keeps the editor composed without overflow at 1920px', async ({ page }) => {
  await openApp(page);
  await expect(canvasSvg(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();

  const metrics = await page.evaluate(() => ({
    clientHeight: document.documentElement.clientHeight,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 1);
});

for (const theme of ['light', 'dark'] as const) {
  test(`no canvas chrome overlaps the artwork at 1920px (${theme})`, async ({ page }) => {
    await openApp(page);
    await setTheme(page, theme);
    await expectNothingOverCanvas(page);
    await openMotion(page);
    await expectNothingOverCanvas(page);
    // Square formats used to push the canvas bar onto the artwork.
    await page.getByRole('navigation', { name: 'Workspace mode' }).getByRole('button', { name: 'Create' }).click();
    await page.getByRole('button', { name: 'All 12 looks' }).click();
    await page.getByRole('option', { name: 'Neon', exact: true }).click();
    await expectNothingOverCanvas(page);
  });
}
