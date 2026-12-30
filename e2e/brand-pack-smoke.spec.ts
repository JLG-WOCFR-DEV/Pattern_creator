import { expect, test, type Page } from '@playwright/test';
import { expectDownload, openApp, openBrandKitSurface, setTheme, waitForLookThumbnails } from './helpers.js';

declare global {
  interface Window {
    brandExportProbe: {
      started: number;
      active: number;
      peak: number;
      released: number;
      resume: () => void;
      restore: () => void;
    };
  }
}

async function holdBrandRenders(page: Page) {
  await page.evaluate(() => {
    const decode = HTMLImageElement.prototype.decode;
    const remove = HTMLImageElement.prototype.removeAttribute;
    const active = new Set<HTMLImageElement>();
    let resume!: () => void;
    const gate = new Promise<void>((resolve) => {
      resume = resolve;
    });
    const probe = (window.brandExportProbe = {
      started: 0,
      active: 0,
      peak: 0,
      released: 0,
      resume,
      restore: () => {},
    });
    HTMLImageElement.prototype.decode = function () {
      if (!this.src.startsWith('data:image/svg+xml')) return decode.call(this);
      probe.started += 1;
      active.add(this);
      probe.active = active.size;
      probe.peak = Math.max(probe.peak, active.size);
      return gate.then(() => decode.call(this));
    };
    HTMLImageElement.prototype.removeAttribute = function (name) {
      if (name === 'src' && active.delete(this)) {
        probe.released += 1;
        probe.active = active.size;
      }
      return remove.call(this, name);
    };
    probe.restore = () => {
      HTMLImageElement.prototype.decode = decode;
      HTMLImageElement.prototype.removeAttribute = remove;
    };
  });
}

test('Brand pack loads Effect only on export and downloads a ZIP', async ({ page }) => {
  const exporterRequests: string[] = [];
  page.on('request', (request) => {
    if (/export-pack-effect-.*\.js/u.test(request.url())) exporterRequests.push(request.url());
  });
  await openApp(page);
  await openBrandKitSurface(page);
  expect(exporterRequests).toHaveLength(0);
  await expectDownload(page, () => page.getByRole('button', { name: 'Export brand pack ZIP' }).click(), {
    suggestedName: /\.zip$/u,
    minBytes: 1024,
  });
  await expect(page.getByRole('status')).toContainText('Brand pack ZIP exported (4 PNG');
  expect(exporterRequests).toHaveLength(1);
  await expect(page.getByRole('button', { name: 'Export brand pack ZIP' })).toBeEnabled();
});

test('Brand pack exports successful PNGs and reports a failed format', async ({ page }) => {
  await openApp(page);
  await openBrandKitSurface(page);
  await page.evaluate(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    let calls = 0;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      calls += 1;
      if (calls === 1) callback(null);
      else encode.call(this, callback, type, quality);
    };
  });
  await expectDownload(page, () => page.getByRole('button', { name: 'Export brand pack ZIP' }).click(), {
    suggestedName: /\.zip$/u,
    minBytes: 1024,
  });
  await expect(page.getByRole('status')).toHaveText(
    /Exported 3 PNG \+ pack manifest; failed formats: (hero|social)\./u,
  );
  await expect(page.getByRole('button', { name: 'Export brand pack ZIP' })).toBeEnabled();
});

test('Brand pack cancellation is immediate during module loading and a new export succeeds', async ({ page }) => {
  let resume!: () => void;
  let loading = false;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route('**/assets/export-pack-effect-*.js', async (route) => {
    loading = true;
    await gate;
    await route.continue();
  });
  const downloads: string[] = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));
  try {
    await openApp(page);
    await openBrandKitSurface(page);
    await page.getByRole('button', { name: 'Export brand pack ZIP' }).click();
    await expect.poll(() => loading).toBe(true);
    const cancel = page.getByRole('button', { name: 'Cancel brand pack export' });
    await cancel.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status')).toHaveText('Brand pack export cancelled.');
    await expect(page.getByRole('button', { name: 'Export brand pack ZIP' })).toBeFocused();
    expect(downloads).toHaveLength(0);
    resume();
    await expectDownload(page, () => page.getByRole('button', { name: 'Export brand pack ZIP' }).click(), {
      suggestedName: /\.zip$/u,
    });
    await expect(page.getByRole('status')).toContainText('Brand pack ZIP exported');
    expect(downloads).toHaveLength(1);
  } finally {
    resume();
  }
});

test('Brand pack cancels two active renders, releases their resources and can restart', async ({ page }) => {
  const downloads: string[] = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));
  await openApp(page);
  await waitForLookThumbnails(page);
  await openBrandKitSurface(page);
  await holdBrandRenders(page);
  await page.getByRole('button', { name: 'Export brand pack ZIP' }).click();
  await expect.poll(() => page.evaluate(() => window.brandExportProbe.started)).toBe(2);
  await page.getByRole('button', { name: 'Cancel brand pack export' }).click();
  await expect(page.getByRole('status')).toHaveText('Brand pack export cancelled.');
  expect(
    await page.evaluate(() => ({
      active: window.brandExportProbe.active,
      peak: window.brandExportProbe.peak,
      released: window.brandExportProbe.released,
    })),
  ).toEqual({ active: 0, peak: 2, released: 2 });
  expect(downloads).toHaveLength(0);
  await page.evaluate(() => {
    window.brandExportProbe.restore();
    window.brandExportProbe.resume();
  });
  await expectDownload(page, () => page.getByRole('button', { name: 'Export brand pack ZIP' }).click(), {
    suggestedName: /\.zip$/u,
  });
  await expect(page.getByRole('status')).toContainText('Brand pack ZIP exported');
  expect(downloads).toHaveLength(1);
});

test('Brand pack snapshots the kit and formats while the editor remains usable', async ({ page }) => {
  await openApp(page);
  await waitForLookThumbnails(page);
  await openBrandKitSurface(page);
  await holdBrandRenders(page);
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export brand pack ZIP' }).click();
  await expect.poll(() => page.evaluate(() => window.brandExportProbe.started)).toBe(2);
  await page.getByRole('textbox', { name: 'Kit name' }).fill('Changed kit');
  await page.getByRole('checkbox', { name: /Square/u }).uncheck();
  await page.evaluate(() => window.brandExportProbe.resume());
  const download = await downloading;
  expect(download.suggestedFilename()).not.toContain('changed-kit');
  await expect(page.getByRole('status')).toContainText('Brand pack ZIP exported (4 PNG');
  expect(await page.evaluate(() => window.brandExportProbe.peak)).toBe(2);
});

test('Leaving Brand mode cancels the pack without a late download', async ({ page }) => {
  const downloads: string[] = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));
  await openApp(page);
  await waitForLookThumbnails(page);
  await openBrandKitSurface(page);
  await holdBrandRenders(page);
  await page.getByRole('button', { name: 'Export brand pack ZIP' }).click();
  await expect.poll(() => page.evaluate(() => window.brandExportProbe.started)).toBe(2);
  await page.getByRole('button', { name: 'Back to Create' }).click();
  await expect.poll(() => page.evaluate(() => window.brandExportProbe.released)).toBe(2);
  await page.evaluate(() => {
    window.brandExportProbe.restore();
    window.brandExportProbe.resume();
  });
  await page.getByRole('button', { name: 'Brand', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Export brand pack ZIP' })).toBeEnabled();
  expect(downloads).toHaveLength(0);
});

test('Brand pack cancellation stays reachable on mobile in light and dark themes', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const theme of ['light', 'dark'] as const) {
    await openApp(page);
    await waitForLookThumbnails(page);
    await setTheme(page, theme);
    await openBrandKitSurface(page);
    await holdBrandRenders(page);
    await page.getByRole('button', { name: 'Export brand pack ZIP' }).click();
    await expect.poll(() => page.evaluate(() => window.brandExportProbe.started)).toBe(2);
    const cancel = page.getByRole('button', { name: 'Cancel brand pack export' });
    await cancel.scrollIntoViewIfNeeded();
    const box = await cancel.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    await page.screenshot({ path: testInfo.outputPath(`brand-pack-${theme}-390.png`) });
    await cancel.click();
    await expect(page.getByRole('status')).toHaveText('Brand pack export cancelled.');
    await page.evaluate(() => {
      window.brandExportProbe.restore();
      window.brandExportProbe.resume();
    });
  }
});
