import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_CONFIG } from '../src/app/app-config.js';
import { wrapConfig } from '../src/templates/config-schema.js';
import { openVariationLab } from './helpers.js';

type BatchProbeState = {
  encoded: number;
  started: number;
  peak: number;
  activeImages: number;
  canvasesReleased: boolean;
  activeUrls: number;
};
declare global {
  interface Window {
    batchProbe: { state: () => BatchProbeState; resume: () => void; pauseTracking: () => void };
  }
}
const comparator = (page: Page) => page.locator('section[aria-labelledby="compare-title"]');
const sidebar = (page: Page) => page.getByRole('complementary', { name: 'Pattern controls' });

async function boot(page: Page) {
  const config = structuredClone(DEFAULT_CONFIG);
  config.seed = 'batch-effect';
  config.canvas = { ...config.canvas, aspectRatio: 'custom', width: 480, height: 320 };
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
  await openVariationLab(page);
  await expect(
    comparator(page)
      .getByRole('checkbox', { name: /Select .* for export/u })
      .first(),
  ).toBeVisible();
}
async function probe(page: Page, mode: 'none' | 'decode' | 'encode' = 'none') {
  await page.evaluate((mode) => {
    const decode = HTMLImageElement.prototype.decode;
    const remove = HTMLImageElement.prototype.removeAttribute;
    const encode = HTMLCanvasElement.prototype.toBlob;
    const getContext = HTMLCanvasElement.prototype.getContext;
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    const images = new Set<HTMLImageElement>();
    const canvases = new Set<HTMLCanvasElement>();
    const urls = new Set<string>();
    let collecting = true;
    let encoded = 0;
    let started = 0;
    let peak = 0;
    let resume!: () => void;
    const gate = new Promise<void>((resolve) => {
      resume = resolve;
    });
    HTMLImageElement.prototype.decode = function () {
      if (!collecting || !this.src.startsWith('data:image/svg+xml')) return decode.call(this);
      images.add(this);
      started++;
      peak = Math.max(peak, images.size);
      return mode === 'decode' ? gate.then(() => decode.call(this)) : decode.call(this);
    };
    HTMLImageElement.prototype.removeAttribute = function (name) {
      if (name === 'src') images.delete(this);
      return remove.call(this, name);
    };
    HTMLCanvasElement.prototype.getContext = function (...args: Parameters<HTMLCanvasElement['getContext']>) {
      if (collecting) canvases.add(this);
      return getContext.apply(this, args);
    } as HTMLCanvasElement['getContext'];
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      encoded += 1;
      return encode.call(
        this,
        mode === 'encode'
          ? (blob) => {
              void gate.then(() => callback(blob));
            }
          : callback,
        type,
        quality,
      );
    };
    URL.createObjectURL = function (blob) {
      const url = create.call(URL, blob);
      urls.add(url);
      return url;
    };
    URL.revokeObjectURL = function (url) {
      urls.delete(url);
      revoke.call(URL, url);
    };
    window.batchProbe = {
      resume,
      pauseTracking: () => {
        collecting = false;
      },
      state: () => ({
        started,
        encoded,
        peak,
        activeImages: images.size,
        activeUrls: urls.size,
        canvasesReleased: [...canvases].every((canvas) => canvas.width === 0 && canvas.height === 0),
      }),
    };
  }, mode);
}
async function released(page: Page) {
  await expect
    .poll(() => page.evaluate(() => window.batchProbe.state()))
    .toMatchObject({ activeImages: 0, activeUrls: 0, canvasesReleased: true });
}

test('exports four real PNGs at 2x in order with two simultaneous renders and shared controls', async ({
  page,
}, testInfo) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/batch-export-effect-[\w-]+\.js/u.test(request.url())) requests.push(request.url());
  });
  await boot(page);
  expect(requests).toEqual([]);
  await probe(page, 'decode');
  const downloads: import('@playwright/test').Download[] = [];
  page.on('download', (download) => downloads.push(download));
  await sidebar(page).getByRole('button', { name: 'Export 4 PNG', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.batchProbe.state().started)).toBe(2);
  await expect(sidebar(page).getByRole('button', { name: 'Exporting…', exact: true })).toBeDisabled();
  await page.evaluate(() => window.batchProbe.resume());
  await expect(comparator(page).getByRole('status')).toHaveText('Exported 4 PNG variants.');
  await expect.poll(() => downloads.length).toBe(4);
  expect(downloads.map((d) => d.suggestedFilename())).toEqual(
    ['a', 'b', 'c', 'd'].map((label) => `pattern-${label}-batch-effe.png`),
  );
  for (let i = 0; i < downloads.length; i++) {
    const path = testInfo.outputPath(`${i}.png`);
    await downloads[i]!.saveAs(path);
    const bytes = await readFile(path);
    expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([960, 640]);
  }
  expect(await page.evaluate(() => window.batchProbe.state().peak)).toBe(2);
  expect(requests).toHaveLength(1);
  await released(page);
});

for (const mode of ['decode', 'encode'] as const) {
  test(`cancels both ${mode} operations, blocks duplicate entry points and ignores late work`, async ({ page }) => {
    await boot(page);
    await probe(page, mode);
    const downloads: string[] = [];
    page.on('download', (d) => downloads.push(d.suggestedFilename()));
    await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('button')].filter(
        (button) => button.textContent === 'Export 4 PNG',
      );
      for (const button of buttons) {
        button.click();
        button.click();
      }
    });
    await expect.poll(() => page.evaluate(() => window.batchProbe.state().started)).toBe(2);
    if (mode === 'encode') await expect.poll(() => page.evaluate(() => window.batchProbe.state().encoded)).toBe(2);
    await sidebar(page).getByRole('button', { name: 'Cancel PNG batch' }).press('Enter');
    await expect(comparator(page).getByRole('status')).toHaveText('PNG batch cancelled. 0 files already exported.');
    await released(page);
    expect(downloads).toEqual([]);
    await page.evaluate(() => window.batchProbe.resume());
    await sidebar(page).getByRole('button', { name: 'Export 4 PNG', exact: true }).click();
    await expect(comparator(page).getByRole('status')).toHaveText('Exported 4 PNG variants.');
    await expect.poll(() => downloads.length).toBe(4);
    expect(await page.evaluate(() => window.batchProbe.state().peak)).toBe(2);
    await released(page);
  });
}

test('closing the comparator aborts active renders and does not download late results', async ({ page }) => {
  await boot(page);
  await probe(page, 'encode');
  const downloads: string[] = [];
  page.on('download', (d) => downloads.push(d.suggestedFilename()));
  await sidebar(page).getByRole('button', { name: 'Export 4 PNG', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.batchProbe.state().encoded)).toBe(2);
  // Returning to Create mounts unrelated gallery thumbnails; inspect the batch's own resources.
  await page.evaluate(() => window.batchProbe.pauseTracking());
  await sidebar(page).getByRole('button', { name: 'Back to canvas', exact: true }).click();
  await expect(comparator(page)).toHaveCount(0);
  await released(page);
  await page.evaluate(async () => {
    window.batchProbe.resume();
    await new Promise(requestAnimationFrame);
  });
  expect(downloads).toEqual([]);
});

test('reports a per-variant encoding failure and continues with the other three', async ({ page }) => {
  await boot(page);
  await probe(page);
  await page.evaluate(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    let failed = false;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      if (!failed) {
        failed = true;
        callback(null);
        return;
      }
      return encode.call(this, callback, type, quality);
    };
  });
  const downloads: string[] = [];
  page.on('download', (d) => downloads.push(d.suggestedFilename()));
  await sidebar(page).getByRole('button', { name: 'Export 4 PNG', exact: true }).click();
  await expect(comparator(page).getByRole('alert')).toContainText('Exported 3 PNG; failed: A:');
  expect(downloads).toHaveLength(3);
  await released(page);
});

test('snapshots selected history names and configs before the lazy import', async ({ page }) => {
  let resume!: () => void;
  let loading = false;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(/batch-export-effect-[\w-]+\.js/u, async (route) => {
    loading = true;
    await gate;
    await route.continue();
  });
  await boot(page);
  await probe(page);
  const history = comparator(page).getByRole('checkbox', { name: /Select .* for export/u });
  await history.first().check();
  const rename = comparator(page)
    .getByRole('textbox', { name: /Rename /u })
    .first();
  await rename.fill('My chosen variant');
  await rename.press('Enter');
  const pending = page.waitForEvent('download');
  await comparator(page).getByRole('button', { name: 'Export selected (1)', exact: true }).click();
  await expect.poll(() => loading).toBe(true);
  await comparator(page).getByRole('textbox', { name: 'Rename My chosen variant' }).fill('Changed later');
  await comparator(page).getByRole('textbox', { name: 'Rename My chosen variant' }).press('Enter');
  await comparator(page).getByRole('button', { name: 'New set', exact: true }).click();
  resume();
  expect((await pending).suggestedFilename()).toBe('pattern-my-chosen-variant-batch-effe.png');
  await expect(comparator(page).getByRole('status')).toHaveText('Exported 1 PNG variants.');
  await released(page);
});

test('cancels while Effect is loading without starting any late render', async ({ page }) => {
  let resume!: () => void;
  let loading = false;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(/batch-export-effect-[\w-]+\.js/u, async (route) => {
    loading = true;
    await gate;
    await route.continue();
  });
  await boot(page);
  await probe(page);
  await sidebar(page).getByRole('button', { name: 'Export 4 PNG', exact: true }).click();
  await expect.poll(() => loading).toBe(true);
  await sidebar(page).getByRole('button', { name: 'Cancel PNG batch' }).click();
  await expect(comparator(page).getByRole('status')).toHaveText('PNG batch cancelled. 0 files already exported.');
  expect(await page.evaluate(() => window.batchProbe.state().started)).toBe(0);
  resume();
  await sidebar(page).getByRole('button', { name: 'Export 4 PNG', exact: true }).click();
  await expect(comparator(page).getByRole('status')).toHaveText('Exported 4 PNG variants.');
  expect(await page.evaluate(() => window.batchProbe.state().started)).toBe(4);
  await released(page);
});

test('the compact comparator can cancel the shared batch with the keyboard', async ({ page }) => {
  await boot(page);
  await page.setViewportSize({ width: 760, height: 960 });
  await probe(page, 'encode');
  await comparator(page).getByRole('button', { name: 'Export 4 PNG', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.batchProbe.state().encoded)).toBe(2);
  await comparator(page).getByRole('button', { name: 'Cancel PNG batch' }).press('Enter');
  await expect(comparator(page).getByRole('status')).toHaveText('PNG batch cancelled. 0 files already exported.');
  await released(page);
  await page.evaluate(() => window.batchProbe.resume());
  await expect(comparator(page).getByRole('button', { name: 'Export 4 PNG', exact: true })).toBeEnabled();
});
