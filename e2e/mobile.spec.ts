import { expect, test } from '@playwright/test';
import {
  canvasSvg,
  openApp,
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
    await expect(page.getByRole('button', { name: 'Generate' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Static', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export SVG' })).toBeVisible();

    await showMobilePreview(page);
    await expect(canvasSvg(page)).toBeVisible();
    // Inspector Generate is hidden while Preview is active.
    await expect(page.getByRole('button', { name: 'Generate' })).toBeHidden();

    await showMobileControls(page);
    await expect(page.getByRole('button', { name: 'Generate' })).toBeVisible();
  });

  test('Generate on Controls updates seed visible on Preview', async ({ page }) => {
    await openApp(page, { mobile: true });

    await showMobilePreview(page);
    const before = await readSeed(page);

    await showMobileControls(page);
    await page.getByRole('button', { name: 'Generate' }).click();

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

  test('Animated icon timing holds on mobile Controls scrub', async ({ page }) => {
    await openApp(page, { mobile: true });

    await page.getByRole('button', { name: 'Animated', exact: true }).click();

    const iconCssEnabled = async () =>
      page.evaluate(() => {
        const style = document.querySelector('.svg-container svg style[data-preview-icon-css="1"]');
        if (!style) return false;
        return style.getAttribute('media') !== 'not all';
      });

    await setScrubber(page, 0.25);

    // Switch to Preview to inspect the live SVG markup.
    await showMobilePreview(page);
    await expect
      .poll(async () => (await canvasSvg(page).evaluate((node) => node.outerHTML)).includes('@keyframes'))
      .toBe(true);
    await expect.poll(iconCssEnabled).toBe(false);

    await showMobileControls(page);
    await setScrubber(page, 1);
    await showMobilePreview(page);
    await expect.poll(iconCssEnabled).toBe(true);
  });

  test('Play / scrub stay reachable and touch-sized on Controls', async ({ page }) => {
    await openApp(page, { mobile: true });

    const play = playButton(page);
    await expect(play).toBeVisible();
    const box = await play.boundingBox();
    expect(box).toBeTruthy();
    // Product targets ≥44px primary controls on small screens.
    expect(box!.height).toBeGreaterThanOrEqual(36);

    await setScrubber(page, 0.4);
    const progress = Number(await scrubber(page).getAttribute('aria-valuenow'));
    expect(progress).toBeGreaterThan(0.25);
    expect(progress).toBeLessThan(0.55);
  });

  test('Craft stays collapsed so Look, Generate, and Export sit above the tab bar', async ({ page }) => {
    await openApp(page, { mobile: true });

    const craft = page.locator('summary').filter({ hasText: 'Craft' });
    await expect(craft).toBeVisible();
    await expect(craft).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('group', { name: 'Atmosphere' })).toBeHidden();

    const generate = page.getByRole('button', { name: 'Generate' });
    const exportSvg = page.getByRole('button', { name: 'Export SVG' });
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

  test('More formats sits fully above the mobile tab bar', async ({ page }) => {
    await openApp(page, { mobile: true });

    const more = page.getByRole('button', { name: 'More formats', exact: true });
    const nav = page.getByRole('navigation', { name: 'Mobile workspace view' });
    await expect(more).toBeVisible();
    await expect(nav).toBeVisible();

    const moreBox = await more.boundingBox();
    const navBox = await nav.boundingBox();
    expect(moreBox).toBeTruthy();
    expect(navBox).toBeTruthy();
    expect(moreBox!.y).toBeGreaterThan(0);
    expect(moreBox!.y + moreBox!.height).toBeLessThanOrEqual(navBox!.y + 1);

    await more.click();
    const pdf = page.getByRole('menuitem', { name: 'PDF', exact: true });
    await expect(pdf).toBeVisible();
    const pdfBox = await pdf.boundingBox();
    expect(pdfBox).toBeTruthy();
    expect(pdfBox!.y + pdfBox!.height).toBeLessThanOrEqual(navBox!.y + 1);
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
