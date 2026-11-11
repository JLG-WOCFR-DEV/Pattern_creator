import { expect, test } from '@playwright/test';
import {
  canvasSvg,
  expectNothingOverCanvas,
  openApp,
  openMotion,
  playButton,
  setScrubber,
  setTheme,
  showMotionInspector,
} from './helpers.js';

test.describe('Pattern Creator tablet (768px)', () => {
  test('uses Preview/Controls split under the 800px breakpoint', async ({ page }) => {
    // openApp auto-detects compact layouts and lands on Controls.
    await openApp(page);

    const nav = page.getByRole('navigation', { name: 'Mobile workspace view' });
    await expect(nav).toBeVisible();
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play motion', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(canvasSvg(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();

    // Motion mode keeps the same split: transport on Preview, inspector on Controls.
    await openMotion(page);
    await expect(playButton(page)).toBeVisible();
    await showMotionInspector(page);
    await expect(page.getByRole('radiogroup', { name: 'Loop' })).toBeVisible();
  });

  test('no horizontal overflow at 768px', async ({ page }) => {
    await openApp(page);

    const metrics = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(metrics.clientWidth).toBeLessThanOrEqual(768);
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);

    await openMotion(page);
    await setScrubber(page, 0.5);
    const previewMetrics = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(previewMetrics.scrollWidth).toBeLessThanOrEqual(previewMetrics.clientWidth + 1);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`no canvas chrome overlaps the artwork at 768px (${theme})`, async ({ page }) => {
      await openApp(page);
      await setTheme(page, theme);
      await page.getByRole('button', { name: 'Preview', exact: true }).click();
      await expectNothingOverCanvas(page);
      await openMotion(page);
      await expectNothingOverCanvas(page);
    });
  }
});
