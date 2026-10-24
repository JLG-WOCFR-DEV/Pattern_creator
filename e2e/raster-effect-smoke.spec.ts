import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_CONFIG } from '../src/app/app-config.js';
import { wrapConfig } from '../src/templates/config-schema.js';
import { readSeed } from './helpers.js';

type ProbeState = { started: number; activeImages: number; canvasesReleased: boolean; activeUrls: number };
declare global {
  interface Window {
    rasterProbe: { state: () => ProbeState; resume: () => void };
  }
}

async function boot(page: Page, format: 'png' | 'webp' = 'png', scale = 1) {
  const config = structuredClone(DEFAULT_CONFIG);
  config.seed = 'effect-raster';
  config.canvas.aspectRatio = 'custom';
  config.canvas.width = 480;
  config.canvas.height = 320;
  config.grid.cols = 2;
  config.grid.rows = 2;
  await page.addInitScript(
    (stored) => {
      localStorage.clear();
      localStorage.setItem('pattern-creator-onboarding:v1', 'done');
      localStorage.setItem('pattern-creator-config:v8', stored);
    },
    JSON.stringify(wrapConfig(config)),
  );
  await page.goto('/');
  await expect(page.locator('#main-content svg').first()).toBeVisible();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption(format);
  await page.getByRole('combobox', { name: 'Scale', exact: true }).selectOption(String(scale));
}

async function probeResources(page: Page, mode: 'decode' | 'encode' | 'none' = 'none') {
  await page.evaluate((mode) => {
    const decode = HTMLImageElement.prototype.decode;
    const remove = HTMLImageElement.prototype.removeAttribute;
    const encode = HTMLCanvasElement.prototype.toBlob;
    const getContext = HTMLCanvasElement.prototype.getContext;
    const createUrl = URL.createObjectURL;
    const revokeUrl = URL.revokeObjectURL;
    const images = new Set<HTMLImageElement>();
    const canvases = new Set<HTMLCanvasElement>();
    const urls = new Set<string>();
    let started = 0;
    let held = false;
    let resume!: () => void;
    const gate = new Promise<void>((resolve) => {
      resume = resolve;
    });
    HTMLImageElement.prototype.decode = function () {
      if (!this.src.startsWith('data:image/svg+xml')) return decode.call(this);
      started += 1;
      images.add(this);
      if (mode === 'decode' && !held) {
        held = true;
        return gate.then(() => decode.call(this));
      }
      return decode.call(this);
    };
    HTMLImageElement.prototype.removeAttribute = function (name) {
      if (name === 'src') images.delete(this);
      return remove.call(this, name);
    };
    HTMLCanvasElement.prototype.getContext = function (...args: Parameters<HTMLCanvasElement['getContext']>) {
      canvases.add(this);
      return getContext.apply(this, args);
    } as HTMLCanvasElement['getContext'];
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      if (mode === 'encode' && !held) {
        held = true;
        return encode.call(
          this,
          (blob) => {
            void gate.then(() => callback(blob));
          },
          type,
          quality,
        );
      }
      return encode.call(this, callback, type, quality);
    };
    URL.createObjectURL = function (blob) {
      const url = createUrl.call(URL, blob);
      urls.add(url);
      return url;
    };
    URL.revokeObjectURL = function (url) {
      urls.delete(url);
      revokeUrl.call(URL, url);
    };
    window.rasterProbe = {
      resume,
      state: () => ({
        started,
        activeImages: images.size,
        activeUrls: urls.size,
        canvasesReleased: [...canvases].every((canvas) => canvas.width === 0 && canvas.height === 0),
      }),
    };
  }, mode);
}
async function expectReleased(page: Page) {
  await expect
    .poll(() => page.evaluate(() => window.rasterProbe.state()))
    .toMatchObject({ activeImages: 0, activeUrls: 0, canvasesReleased: true });
}
async function imageSize(page: Page, bytes: Buffer, type: string) {
  return page.evaluate(
    async ({ data, type }) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(data)], { type }));
      try {
        return { width: bitmap.width, height: bitmap.height };
      } finally {
        bitmap.close();
      }
    },
    { data: Array.from(bytes), type },
  );
}

for (const [format, scale] of [
  ['png', 1],
  ['webp', 2],
] as const) {
  test(`${format} stays lazy and downloads the requested format at ${scale}x`, async ({ page }, testInfo) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (/studio-raster-effect-[\w-]+\.js/u.test(request.url())) requests.push(request.url());
    });
    await boot(page, format, scale);
    expect(requests).toEqual([]);
    await probeResources(page);
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: `Download ${format.toUpperCase()}`, exact: true }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toMatch(new RegExp(`^pattern-effect-raster-.*\\.${format}$`));
    const filename = testInfo.outputPath(`studio.${format}`);
    await download.saveAs(filename);
    const bytes = await readFile(filename);
    if (format === 'png') expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    else expect(bytes.subarray(8, 12).toString()).toBe('WEBP');
    expect(await imageSize(page, bytes, `image/${format}`)).toEqual({ width: 480 * scale, height: 320 * scale });
    expect(requests).toHaveLength(1);
    await expect(
      page.getByRole('dialog', { name: 'Export creation' }).getByText('Image exported.', { exact: true }),
    ).toBeVisible();
    await expectReleased(page);
  });
}

for (const format of ['png', 'webp'] as const) {
  for (const mode of ['decode', 'encode'] as const) {
    test(`${format} cancels pending ${mode}, restores its controls and ignores late work`, async ({ page }) => {
      const downloads: string[] = [];
      page.on('download', (item) => downloads.push(item.suggestedFilename()));
      await boot(page, format, 2);
      await probeResources(page, mode);
      const button = page.getByRole('button', { name: `Download ${format.toUpperCase()}`, exact: true });
      // Exercise duplicate submissions in the same turn as well as the disabled button state.
      await button.evaluate((element) => {
        (element as HTMLButtonElement).click();
        (element as HTMLButtonElement).click();
      });
      await expect(
        page.getByRole('status').filter({ hasText: mode === 'encode' ? 'Encoding' : 'Rendering' }),
      ).toBeVisible();
      await expect.poll(() => page.evaluate(() => window.rasterProbe.state().started)).toBe(1);
      await expect(button).toBeDisabled();
      await expect(page.getByRole('combobox', { name: 'Scale', exact: true })).toBeDisabled();
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Export', exact: true }).click();
      await expect(page.getByRole('combobox', { name: 'Format', exact: true })).toHaveValue(format);
      await expect(page.getByRole('combobox', { name: 'Scale', exact: true })).toHaveValue('2');
      await page.getByRole('button', { name: 'Cancel', exact: true }).press('Enter');
      await expect(
        page.getByRole('dialog', { name: 'Export creation' }).getByText('Image export cancelled.', { exact: true }),
      ).toBeVisible();
      await expectReleased(page);
      expect(downloads).toEqual([]);
      await page.evaluate(() => window.rasterProbe.resume());
      const pending = page.waitForEvent('download');
      await button.click();
      await pending;
      await expect(
        page.getByRole('dialog', { name: 'Export creation' }).getByText('Image exported.', { exact: true }),
      ).toBeVisible();
      expect(downloads).toHaveLength(1);
      await expectReleased(page);
    });
  }
}

test('WebP fallback to PNG is reported and can be retried as PNG', async ({ page }) => {
  const downloads: string[] = [];
  page.on('download', (item) => downloads.push(item.suggestedFilename()));
  await boot(page, 'webp');
  await probeResources(page);
  await page.evaluate(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      return encode.call(this, callback, type === 'image/webp' ? 'image/png' : type, quality);
    };
  });
  await page.getByRole('button', { name: 'Download WEBP', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Try PNG');
  expect(downloads).toEqual([]);
  await expectReleased(page);
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('png');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click();
  await pending;
  expect(downloads).toHaveLength(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expectReleased(page);
});

test('download failure revokes its URL, releases pixels and allows retry', async ({ page }) => {
  await boot(page);
  await probeResources(page);
  await page.evaluate(() => {
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download.endsWith('.png')) {
        HTMLAnchorElement.prototype.click = click;
        throw new Error('Download blocked');
      }
      return click.call(this);
    };
  });
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Could not download');
  await expectReleased(page);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click();
  await pending;
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expectReleased(page);
});

test('cancels a pending Effect import without starting a late render', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let loading = false;
  await page.route(/studio-raster-effect-[\w-]+\.js/u, async (route) => {
    loading = true;
    await gate;
    await route.continue();
  });
  const downloads: string[] = [];
  page.on('download', (item) => downloads.push(item.suggestedFilename()));
  await boot(page);
  await probeResources(page);
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click();
  await expect.poll(() => loading).toBe(true);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Export creation' }).getByText('Image export cancelled.', { exact: true }),
  ).toBeVisible();
  await expectReleased(page);
  expect(await page.evaluate(() => window.rasterProbe.state().started)).toBe(0);
  release();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click();
  await pending;
  expect(downloads).toHaveLength(1);
  expect(await page.evaluate(() => window.rasterProbe.state().started)).toBe(1);
});

test('freezes the document and scale before loading the Effect exporter', async ({ page }, testInfo) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let loading = false;
  await page.route(/studio-raster-effect-[\w-]+\.js/u, async (route) => {
    loading = true;
    await gate;
    await route.continue();
  });
  await boot(page, 'webp', 2);
  const originalSeed = await readSeed(page);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download WEBP', exact: true }).click();
  await expect.poll(() => loading).toBe(true);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect.poll(() => readSeed(page)).not.toBe(originalSeed);
  release();
  const download = await pending;
  expect(download.suggestedFilename()).toContain(originalSeed);
  const filename = testInfo.outputPath('frozen.webp');
  await download.saveAs(filename);
  expect(await imageSize(page, await readFile(filename), 'image/webp')).toEqual({ width: 960, height: 640 });
});

test('a failed SVG decode releases its image and permits a successful retry', async ({ page }) => {
  await boot(page);
  await probeResources(page);
  await page.evaluate(() => {
    const decode = HTMLImageElement.prototype.decode;
    let failed = false;
    HTMLImageElement.prototype.decode = function () {
      if (!failed && this.src.startsWith('data:image/svg+xml')) {
        failed = true;
        this.src = 'data:image/svg+xml;charset=utf-8,%3Cinvalid';
      }
      return decode.call(this);
    };
  });
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('image could not be rendered');
  await expectReleased(page);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click();
  await pending;
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expectReleased(page);
});
