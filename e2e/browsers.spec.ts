import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ALL_FORMATS, BufferSource, Input } from 'mediabunny';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_CONFIG } from '../src/app/app-config.js';
import { wrapConfig } from '../src/templates/config-schema.js';
import type { GeneratorConfig } from '../src/generator/types.js';
import { downloadFormat, expectDownload, openApp, openExportFormat, openVariationLab, readSeed } from './helpers.js';

// The journey every engine must complete. Chrome-only details stay in the other suites.

/** Short and light, so encoding time does not depend on the engine's software renderer. */
function document(seed: string): GeneratorConfig {
  const config = structuredClone(DEFAULT_CONFIG);
  config.seed = seed;
  config.canvas = { ...config.canvas, width: 480, height: 320 };
  config.grid = { ...config.grid, cols: 6, rows: 4 };
  config.animation = { ...config.animation, mode: 'once', durationMs: 600 };
  config.motion.reveal = { ...config.motion.reveal, durationMs: 600, staggerMs: 0 };
  return config;
}

async function boot(page: Page, config = document('engine')) {
  await page.addInitScript(
    (stored) => {
      if (sessionStorage.getItem('booted')) return;
      sessionStorage.setItem('booted', '1');
      localStorage.clear();
      localStorage.setItem('pattern-creator-onboarding:v1', 'done');
      localStorage.setItem('pattern-creator-config:v8', stored);
    },
    JSON.stringify(wrapConfig(config)),
  );
  await page.goto('/');
  await expect(page.locator('#main-content svg').first()).toBeVisible();
}

async function closeExport(page: Page) {
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Export creation' })).toBeHidden();
}

/** Firefox saves a WebP like any file, then opens it in a tab by default, which replaces the download event. */
async function downloadWebP(page: Page): Promise<Buffer> {
  const saved = Promise.race([
    page.waitForEvent('download').then((download) => download.path()),
    page.waitForEvent('popup').then((tab) => fileURLToPath(tab.url())),
  ]);
  await downloadFormat(page, 'webp');
  return readFile(await saved);
}

let problems: string[] = [];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
});
test.afterEach(() => expect(problems).toEqual([]));

test('starts, generates with mouse and keyboard, and undoes', async ({ page }) => {
  await openApp(page);
  const first = await readSeed(page);
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect.poll(() => readSeed(page)).not.toBe(first);
  const second = await readSeed(page);
  await page.getByRole('button', { name: 'Generate', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => readSeed(page)).not.toBe(second);
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect.poll(() => readSeed(page)).toBe(second);

  await page.getByRole('option', { name: 'Neon', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Neon', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Export', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Export creation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Export creation' })).toBeHidden();
});

test('downloads SVG, PNG and a project file', async ({ page }) => {
  await boot(page);
  await expectDownload(page, () => downloadFormat(page, 'svg'), { contentTypeIncludes: 'svg', minBytes: 2000 });
  const png = await expectDownload(page, () => downloadFormat(page, 'png'), { contentTypeIncludes: 'png' });
  const small = await readFile((await png.path())!);
  expect([small.readUInt32BE(16), small.readUInt32BE(20)]).toEqual([480, 320]);
  await page.getByLabel('Scale', { exact: true }).selectOption('2');
  const large = await expectDownload(page, () => downloadFormat(page, 'png'), { contentTypeIncludes: 'png' });
  expect((await readFile((await large.path())!)).readUInt32BE(16)).toBe(960);
  const project = await expectDownload(page, () => downloadFormat(page, 'project'));
  expect(JSON.parse(await readFile((await project.path())!, 'utf8')).document.config.seed).toBe('engine');
});

test('downloads WebP, or explains why not and offers PNG', async ({ page, browserName }) => {
  await boot(page);
  await openExportFormat(page);
  const select = page.getByRole('dialog', { name: 'Export creation' }).getByLabel('Format', { exact: true });
  const option = select.locator('option[value="webp"]');
  const hint = page.getByText('This browser cannot create WebP images. Use PNG instead.');
  if (await option.isDisabled()) {
    // Safari is the only engine without a WebP encoder.
    expect(browserName).toBe('webkit');
    await expect(hint).toBeVisible();
    await closeExport(page);
    // The Neon look recommends WebP: the look text and the export panel both fall back to PNG.
    await page.getByRole('option', { name: 'Neon', exact: true }).click();
    await expect(page.getByText(/Best export: PNG\./)).toBeVisible();
    await openExportFormat(page);
    await expect(select).toHaveValue('png');
    return;
  }
  await expect(hint).toHaveCount(0);
  expect((await downloadWebP(page)).subarray(8, 12).toString()).toBe('WEBP');
});

for (const format of ['webm', 'mp4', 'animated-svg'] as const) {
  test(`exports a playable ${format}`, async ({ page }) => {
    await boot(page);
    const file = await expectDownload(page, () => downloadFormat(page, format), { minBytes: 1024, timeout: 60_000 });
    const bytes = await readFile((await file.path())!);
    if (format === 'animated-svg') {
      expect(bytes.toString('utf8')).toContain('<svg');
      return;
    }
    const input = new Input({ source: new BufferSource(bytes), formats: ALL_FORMATS });
    try {
      const track = (await input.getPrimaryVideoTrack())!;
      expect(await input.computeDuration()).toBeGreaterThan(0.3);
      expect((await track.computePacketStats()).packetCount).toBeGreaterThan(2);
      expect(['avc', 'vp8', 'vp9']).toContain(await track.getCodec());
      if (format === 'mp4') expect(await track.getDisplayWidth()).toBe(1920);
    } finally {
      input.dispose();
    }
  });
}

test('disables a video format the browser cannot encode and names another', async ({ page }) => {
  await page.addInitScript(() => {
    if ('VideoEncoder' in window) VideoEncoder.isConfigSupported = async (config) => ({ config, supported: false });
  });
  await boot(page);
  await openExportFormat(page);
  await expect(page.getByText('This browser cannot encode MP4 videos. Use WebM instead.')).toBeVisible();
  await expect(page.locator('option[value="mp4"]')).toBeDisabled();
  await closeExport(page);
  await page
    .getByRole('navigation', { name: 'Workspace mode' })
    .getByRole('button', { name: 'Motion', exact: true })
    .click();
  await page.getByRole('region', { name: 'Motion transport' }).getByRole('button', { name: 'Export video…' }).click();
  await expect(page.getByRole('combobox', { name: 'Format', exact: true })).toHaveValue('webm');
});

test('saves a creation that reopens after a reload', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: /saved/i })).toBeVisible();
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect.poll(() => readSeed(page)).not.toBe('engine');
  await page.reload();
  const thumbnail = await page.evaluate(
    () => JSON.parse(localStorage.getItem('pattern-creator-gallery:v1') ?? '[]')[0]?.thumb as string,
  );
  // Safari falls back to JPEG: a PNG would fill the storage several times faster.
  expect(thumbnail).toMatch(/^data:image\/(?:webp|jpeg);base64,/);
  await page.getByRole('button', { name: 'Saved', exact: true }).click();
  await page
    .getByRole('button', { name: /^Open creation / })
    .first()
    .click();
  await expect.poll(() => readSeed(page)).toBe('engine');
});

test('shares a link that opens the same creation', async ({ page }) => {
  // Reading the clipboard needs a permission only Chrome grants to tests, so record what the app writes.
  await page.addInitScript(() => {
    const write = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = async (text) => {
      sessionStorage.setItem('copied', text);
      await write(text).catch(() => undefined);
    };
  });
  await boot(page);
  await openExportFormat(page);
  await page.getByRole('button', { name: 'Copy link', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Share URL' })).toBeVisible();
  const url = (await page.evaluate(() => sessionStorage.getItem('copied')))!;
  const friend = await page.context().newPage();
  await friend.goto(url);
  await expect(friend.locator('svg').first()).toBeVisible();
  await friend.getByRole('button', { name: /Open in editor/ }).click();
  await expect.poll(() => readSeed(friend)).toBe('engine');
  await friend.close();
});

test('copies the SVG and keeps touch-sized lists on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await openExportFormat(page);
  // Safari would shrink its own control to 18px. Measured one by one: evaluateAll on this named dialog
  // crashes Playwright's Firefox (1572), while the same reads from page code do not.
  const lists = page.getByRole('dialog', { name: 'Export creation' }).locator('select');
  const count = await lists.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    expect((await lists.nth(index).boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole('button', { name: 'Copy SVG', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'SVG copied to clipboard.' })).toBeVisible();
});

test('prints a PDF from a window holding the artwork', async ({ page }) => {
  await page.context().addInitScript(() => {
    window.print = () => window.document.body.setAttribute('data-printed', 'true');
  });
  await boot(page);
  const popup = page.waitForEvent('popup');
  await downloadFormat(page, 'pdf');
  const print = await popup;
  await expect(print.locator('svg')).toBeVisible();
  await expect(print.locator('body')).toHaveAttribute('data-printed', 'true');
});

test('compares variants and downloads the four images', async ({ page }) => {
  await boot(page);
  await openVariationLab(page);
  const names: string[] = [];
  page.on('download', (download) => names.push(download.suggestedFilename()));
  await page.getByRole('button', { name: 'Export 4 PNG', exact: true }).first().click();
  await expect.poll(() => new Set(names).size, { timeout: 30_000 }).toBe(4);
});
