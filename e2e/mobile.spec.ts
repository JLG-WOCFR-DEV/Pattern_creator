import { expect, test } from '@playwright/test';
import {
  canvasSvg,
  expectNothingOverCanvas,
  openApp,
  openMotion,
  playButton,
  readSeed,
  scrubber,
  setScrubber,
  showMobileControls,
  showMobilePreview,
} from './helpers.js';

test.describe('Pattern Creator mobile (390px)', () => {
  test('Preview / Controls nav toggles canvas and inspector', async ({ page }) => {
    await openApp(page, { mobile: true });

    // openApp leaves us on Controls for Generate.
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Still', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeVisible();

    await showMobilePreview(page);
    await expect(canvasSvg(page)).toBeVisible();
    // Inspector Generate is hidden while Preview is active.
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();

    await showMobileControls(page);
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
  });

  test('Generate on Controls updates seed visible on Preview', async ({ page }) => {
    await openApp(page, { mobile: true });

    await showMobilePreview(page);
    const before = await readSeed(page);

    await showMobileControls(page);
    await page.getByRole('button', { name: 'Generate', exact: true }).click();

    await showMobilePreview(page);
    await expect
      .poll(
        async () => {
          const next = await readSeed(page);
          return next.length > 0 && next !== before;
        },
        { timeout: 10_000 },
      )
      .toBe(true);
  });

  test('Animated icon timing holds on the mobile transport scrub', async ({ page }) => {
    await openApp(page, { mobile: true });

    await page.getByRole('button', { name: 'Live', exact: true }).click();

    const iconCssEnabled = async () =>
      page.evaluate(() => {
        const style = document.querySelector('.svg-container svg style[data-preview-icon-css="1"]');
        if (!style) return false;
        return style.getAttribute('media') !== 'not all';
      });

    // Motion mode lands on Preview: canvas above, transport below.
    await openMotion(page);
    await setScrubber(page, 0.25);
    await expect
      .poll(async () => (await canvasSvg(page).evaluate((node) => node.outerHTML)).includes('@keyframes'))
      .toBe(true);
    await expect.poll(iconCssEnabled).toBe(false);

    await setScrubber(page, 1);
    await expect.poll(iconCssEnabled).toBe(true);
  });

  test('Play / scrub stay reachable and touch-sized in the mobile transport', async ({ page }) => {
    await openApp(page, { mobile: true });
    await openMotion(page);

    const play = playButton(page);
    await expect(play).toBeVisible();
    const box = await play.boundingBox();
    expect(box).toBeTruthy();
    // Product targets ≥44px primary controls on small screens.
    expect(box!.height).toBeGreaterThanOrEqual(44);

    await setScrubber(page, 0.4);
    const progress = Number(await scrubber(page).getAttribute('aria-valuenow'));
    expect(progress).toBeGreaterThan(0.25);
    expect(progress).toBeLessThan(0.55);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`no canvas chrome overlaps the artwork in Create and Motion (${theme})`, async ({ page }) => {
      await openApp(page, { mobile: true, compactView: 'preview' });
      if (theme === 'dark') {
        await showMobileControls(page);
        await page.getByRole('button', { name: /Switch to dark/ }).click();
        await showMobilePreview(page);
      }
      // Under 480 px the canvas options fold into a View menu that takes its own row.
      await expect(page.locator('#main-content summary').filter({ hasText: 'View' })).toBeVisible();
      await expectNothingOverCanvas(page);
      await openMotion(page);
      await expectNothingOverCanvas(page);
      await page.locator('#main-content summary').filter({ hasText: 'View' }).click();
      await expect(page.getByRole('combobox', { name: 'Preview context' })).toBeVisible();
      await expectNothingOverCanvas(page);
    });
  }

  test('Craft stays collapsed so Look, Generate, and Export sit above the tab bar', async ({ page }) => {
    await openApp(page, { mobile: true });

    const craft = page.locator('summary').filter({ hasText: 'Craft' });
    await expect(craft).toBeVisible();
    await expect(craft).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('group', { name: 'Atmosphere' })).toBeHidden();

    const generate = page.getByRole('button', { name: 'Generate', exact: true });
    const exportSvg = page.getByRole('button', { name: 'Export', exact: true });
    const nav = page.getByRole('navigation', { name: 'Mobile workspace view' });
    await expect(generate).toBeVisible();
    await expect(exportSvg).toBeVisible();

    const generateBox = await generate.boundingBox();
    const exportBox = await exportSvg.boundingBox();
    const navBox = await nav.boundingBox();
    expect(generateBox).toBeTruthy();
    expect(exportBox).toBeTruthy();
    expect(navBox).toBeTruthy();
    expect(generateBox!.y + generateBox!.height).toBeLessThanOrEqual(navBox!.y + 1);
    expect(exportBox!.y + exportBox!.height).toBeLessThanOrEqual(navBox!.y + 1);

    await craft.click();
    await expect(craft).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('group', { name: 'Atmosphere' })).toBeVisible();
    const chip = page.getByRole('group', { name: 'Atmosphere' }).getByRole('button').first();
    const chipBox = await chip.boundingBox();
    expect(chipBox).toBeTruthy();
    expect(chipBox!.height).toBeGreaterThanOrEqual(44);
  });

  test('export panel stays within the mobile viewport', async ({ page }) => {
    await openApp(page, { mobile: true });
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const panel = page.getByRole('dialog', { name: 'Export creation' });
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(391);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    await panel.getByLabel('Format', { exact: true }).selectOption('webp');
    await expect(page.getByRole('button', { name: 'Download WEBP' })).toBeVisible();
  });

  test('no horizontal overflow at 390px', async ({ page }) => {
    await openApp(page, { mobile: true });

    const metrics = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(metrics.clientWidth).toBeLessThanOrEqual(390);
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);

    await showMobilePreview(page);
    const previewMetrics = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(previewMetrics.scrollWidth).toBeLessThanOrEqual(previewMetrics.clientWidth + 1);
  });
});
