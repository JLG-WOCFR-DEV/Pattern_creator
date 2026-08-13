import { expect, test } from '@playwright/test';
import {
  applySeamlessTexturePreset,
  applySoftDawnLook,
  canvasSvg,
  canvasSvgMarkup,
  openApp,
  setTheme,
  settlePreviewFrame,
  showMobilePreview,
} from './helpers.js';

test.describe('V1.3 screenshot gate', () => {
  test.describe.configure({ mode: 'serial' });

  test('Dawn settled canvas — 1280 light', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await setTheme(page, 'light');
    await applySoftDawnLook(page);
    await settlePreviewFrame(page);
    await expect
      .poll(async () => (await canvasSvgMarkup(page)).includes('data-background-material="paper"'))
      .toBe(true);
    await expect(canvasSvg(page)).toHaveScreenshot('dawn-settled-1280-light.png');
  });

  test('Tile seamless 3×3 canvas — 1280 light', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await setTheme(page, 'light');
    await applySeamlessTexturePreset(page);
    await settlePreviewFrame(page);
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('id="seamless-tile"')).toBe(true);
    await expect(canvasSvg(page)).toHaveScreenshot('tile-seamless-1280-light.png');
  });

  test('Dawn preview — 390 light', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openApp(page, { mobile: true, compactView: 'preview' });
    await settlePreviewFrame(page);
    await expect(canvasSvg(page)).toHaveScreenshot('dawn-preview-390-light.png');
  });

  test('Dawn settled canvas — 1280 dark', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await setTheme(page, 'dark');
    await applySoftDawnLook(page);
    await settlePreviewFrame(page);
    await expect(canvasSvg(page)).toHaveScreenshot('dawn-settled-1280-dark.png');
  });
});
