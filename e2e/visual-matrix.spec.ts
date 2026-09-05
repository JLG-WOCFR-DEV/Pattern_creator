import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  applySeamlessTexturePreset,
  applySunsetLook,
  canvasSvg,
  canvasSvgMarkup,
  openApp,
  openBrandKitSurface,
  openVariationLab,
  setTheme,
  settlePreviewFrame,
  showMobileControls,
  showMobilePreview,
} from './helpers.js';

/**
 * H.1 / H.1.1 — Visual matrix for V1.2 release QA.
 * Writes full chrome + canvas crops under output/playwright/v1.2/ plus index.html.
 *
 * Matrix:
 *   1280 light / 1280 dark × Create (Dawn default), Sunset, Seamless wrap, Variation Lab, Brand Kit
 *   768 preview × Create, Sunset, Seamless wrap
 *   390 controls × Create, Sunset
 */
const OUT_DIR = path.join('output', 'playwright', 'v1.2');

type SceneId = 'create-default' | 'sunset' | 'seamless-wrap' | 'variation-lab' | 'brand-kit';

async function captureShot(page: Page, filename: string) {
  mkdirSync(OUT_DIR, { recursive: true });
  await page
    .locator('.sidebar')
    .evaluate((node) => {
      node.scrollTop = 0;
    })
    .catch(() => undefined);
  const filePath = path.join(OUT_DIR, filename);
  await page.screenshot({ path: filePath, fullPage: false, animations: 'disabled' });
  const canvas = canvasSvg(page);
  if (await canvas.isVisible().catch(() => false)) {
    const cropName = filename.replace(/\.png$/u, '-canvas.png');
    const chrome = page.locator(
      '#main-content [role="toolbar"][aria-label="Canvas controls"], #main-content .info-overlay',
    );
    await chrome
      .evaluateAll((nodes) => {
        for (const node of nodes) {
          if (node instanceof HTMLElement) node.style.visibility = 'hidden';
        }
      })
      .catch(() => undefined);
    await canvas.screenshot({ path: path.join(OUT_DIR, cropName), animations: 'disabled' }).catch(() => undefined);
    await chrome
      .evaluateAll((nodes) => {
        for (const node of nodes) {
          if (node instanceof HTMLElement) node.style.visibility = '';
        }
      })
      .catch(() => undefined);
  }
  return filePath;
}

function writeIndexHtml() {
  mkdirSync(OUT_DIR, { recursive: true });
  const files = readdirSync(OUT_DIR)
    .filter((name) => name.endsWith('.png'))
    .sort();
  const rows = files
    .map((name) => `<figure><img src="./${name}" alt="${name}" /><figcaption>${name}</figcaption></figure>`)
    .join('\n');
  writeFileSync(
    path.join(OUT_DIR, 'index.html'),
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Pattern Creator v1.2 visual matrix</title>
  <style>
    body { margin: 24px; font: 13px/1.4 -apple-system, BlinkMacSystemFont, sans-serif; background: #f4f4f5; color: #18181b; }
    h1 { font-size: 18px; letter-spacing: -0.02em; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 16px; }
    figure { margin: 0; background: #fff; border: 1px solid #e4e4e7; border-radius: 10px; overflow: hidden; }
    img { display: block; width: 100%; height: auto; }
    figcaption { padding: 8px 10px; font-family: ui-monospace, SFMono-Regular, monospace; font-size: 11px; color: #52525b; }
  </style>
</head>
<body>
  <h1>Pattern Creator v1.2 — visual matrix</h1>
  <p>${files.length} PNGs. Open this file for a side-by-side human pass. Pixel-diff is not gated.</p>
  <div class="grid">${rows}</div>
</body>
</html>
`,
  );
}

async function prepareScene(page: Page, scene: SceneId, compact: boolean) {
  switch (scene) {
    case 'create-default':
      await settlePreviewFrame(page);
      break;
    case 'sunset':
      if (compact) {
        if (await page.getByRole('button', { name: 'Controls', exact: true }).isVisible()) {
          await showMobileControls(page);
        }
      }
      await applySunsetLook(page);
      if (compact) await showMobilePreview(page).catch(() => undefined);
      await settlePreviewFrame(page);
      await expect
        .poll(async () => (await canvasSvgMarkup(page)).includes('data-background-material="paper"'))
        .toBe(true);
      break;
    case 'seamless-wrap':
      if (compact) {
        if (await page.getByRole('button', { name: 'Controls', exact: true }).isVisible()) {
          await showMobileControls(page);
        }
      }
      await applySeamlessTexturePreset(page);
      if (compact) await showMobilePreview(page).catch(() => undefined);
      await settlePreviewFrame(page);
      await expect.poll(async () => (await canvasSvgMarkup(page)).includes('data-seamless-wrap="1"')).toBe(true);
      break;
    case 'variation-lab':
      await openVariationLab(page);
      await settlePreviewFrame(page).catch(() => undefined);
      await expect(page.getByRole('heading', { name: 'Variation Lab' })).toBeVisible();
      break;
    case 'brand-kit':
      await openBrandKitSurface(page);
      await expect(page.getByRole('heading', { name: 'Brand kit' })).toBeVisible();
      await page.getByRole('heading', { name: 'Brand kit' }).scrollIntoViewIfNeeded();
      break;
  }
}

async function returnToCreate(page: Page) {
  const back = page.getByRole('button', { name: 'Back to canvas' });
  if (await back.isVisible().catch(() => false)) await back.click();
  const backCreate = page.getByRole('button', { name: 'Back to Create' });
  if (await backCreate.isVisible().catch(() => false)) await backCreate.click();
}

test.describe('H.1 visual matrix V1.2', () => {
  test.describe.configure({ mode: 'serial' });

  test('1280 light — Create / Sunset / Seamless wrap / Variation Lab / Brand Kit', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await setTheme(page, 'light');

    for (const scene of ['create-default', 'sunset', 'seamless-wrap', 'variation-lab', 'brand-kit'] as const) {
      if (scene !== 'create-default') {
        await returnToCreate(page);
        await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
      }
      await prepareScene(page, scene, false);
      await captureShot(page, `1280-light-${scene}.png`);
    }
  });

  test('1280 dark — Create / Sunset / Seamless wrap / Variation Lab / Brand Kit', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await setTheme(page, 'dark');

    for (const scene of ['create-default', 'sunset', 'seamless-wrap', 'variation-lab', 'brand-kit'] as const) {
      if (scene !== 'create-default') {
        await returnToCreate(page);
      }
      await prepareScene(page, scene, false);
      await setTheme(page, 'dark');
      await captureShot(page, `1280-dark-${scene}.png`);
    }
  });

  test('768 preview — Create / Sunset / Seamless wrap', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await openApp(page, { compactView: 'preview' });
    await setTheme(page, 'light');
    await expect(canvasSvg(page)).toBeVisible();
    await captureShot(page, '768-preview-create-default.png');

    await showMobileControls(page);
    await applySunsetLook(page);
    await showMobilePreview(page);
    await settlePreviewFrame(page);
    await expect
      .poll(async () => (await canvasSvgMarkup(page)).includes('data-background-material="paper"'))
      .toBe(true);
    await captureShot(page, '768-preview-sunset.png');

    await showMobileControls(page);
    await applySeamlessTexturePreset(page);
    await showMobilePreview(page);
    await settlePreviewFrame(page);
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('data-seamless-wrap="1"')).toBe(true);
    await captureShot(page, '768-preview-seamless-wrap.png');
  });

  test('390 controls — Create / Sunset', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openApp(page, { mobile: true, compactView: 'controls' });
    await setTheme(page, 'light');
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
    await captureShot(page, '390-controls-create-default.png');

    await applySunsetLook(page);
    await expect(page.getByRole('option', { name: 'Sunset', exact: true })).toHaveAttribute('aria-selected', 'true');
    await captureShot(page, '390-controls-sunset.png');
  });

  test('manifest: expected PNG filenames are listed for QA', async () => {
    const expected = [
      '1280-light-create-default.png',
      '1280-light-sunset.png',
      '1280-light-seamless-wrap.png',
      '1280-light-variation-lab.png',
      '1280-light-brand-kit.png',
      '1280-dark-create-default.png',
      '1280-dark-sunset.png',
      '1280-dark-seamless-wrap.png',
      '1280-dark-variation-lab.png',
      '1280-dark-brand-kit.png',
      '768-preview-create-default.png',
      '768-preview-sunset.png',
      '768-preview-seamless-wrap.png',
      '390-controls-create-default.png',
      '390-controls-sunset.png',
    ];
    expect(expected).toHaveLength(15);
    expect(new Set(expected).size).toBe(15);
    writeIndexHtml();
  });
});
