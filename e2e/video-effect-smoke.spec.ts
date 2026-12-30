import { readFile } from 'node:fs/promises';
import { ALL_FORMATS, BufferSource, Input } from 'mediabunny';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_CONFIG } from '../src/app/app-config.js';
import { wrapConfig } from '../src/templates/config-schema.js';
import { waitForLookThumbnails } from './helpers.js';

async function boot(page: Page, durationMs = 400) {
  const config = structuredClone(DEFAULT_CONFIG);
  config.seed = 'effect-video';
  config.animation.mode = 'launch';
  config.animation.durationMs = durationMs;
  config.cellAnimation.enabled = false;
  config.cellAnimation.durationMs = 1;
  config.cellAnimation.staggerMs = 0;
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
  await waitForLookThumbnails(page);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
}

/** Probe actual browser resources; pause the second decoded frame after an encoder/recorder starts. */
async function holdVideoFrame(page: Page) {
  await page.evaluate(() => {
    const decode = HTMLImageElement.prototype.decode;
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;
    const getContext = HTMLCanvasElement.prototype.getContext;
    const capture = HTMLCanvasElement.prototype.captureStream;
    const Encoder = window.VideoEncoder;
    const active = new Set<HTMLImageElement>();
    const canvases = new Set<HTMLCanvasElement>();
    const streams: MediaStream[] = [];
    const encoders: VideoEncoder[] = [];
    let count = 0;
    let resume!: () => void;
    const gate = new Promise<void>((resolve) => {
      resume = resolve;
    });
    HTMLImageElement.prototype.decode = function () {
      if (!this.src.startsWith('data:image/svg+xml')) return decode.call(this);
      active.add(this);
      count += 1;
      return count === 2 ? gate.then(() => decode.call(this)) : decode.call(this);
    };
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      ...src,
      set(value: string) {
        if (!value) active.delete(this);
        src.set!.call(this, value);
      },
    });
    HTMLCanvasElement.prototype.getContext = function (...args: Parameters<HTMLCanvasElement['getContext']>) {
      canvases.add(this);
      return getContext.apply(this, args);
    } as HTMLCanvasElement['getContext'];
    HTMLCanvasElement.prototype.captureStream = function (fps) {
      const stream = capture.call(this, fps);
      streams.push(stream);
      return stream;
    };
    window.VideoEncoder = class extends Encoder {
      constructor(init: VideoEncoderInit) {
        super(init);
        encoders.push(this);
      }
    };
    (window as unknown as { videoProbe: unknown }).videoProbe = {
      resume,
      state: () => ({
        count,
        active: active.size,
        canvasesReleased: [...canvases].every((canvas) => canvas.width === 0 && canvas.height === 0),
        tracksReleased: streams.every((stream) => stream.getTracks().every((track) => track.readyState === 'ended')),
        encodersReleased: encoders.every((encoder) => encoder.state === 'closed'),
      }),
    };
  });
}
async function probe(page: Page) {
  return page.evaluate(() =>
    (
      window as unknown as {
        videoProbe: {
          state: () => {
            count: number;
            active: number;
            canvasesReleased: boolean;
            tracksReleased: boolean;
            encodersReleased: boolean;
          };
        };
      }
    ).videoProbe.state(),
  );
}

for (const format of ['mp4', 'webm'] as const) {
  test(`${format} stays lazy and downloads a playable video`, async ({ page }, testInfo) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (/\/(mp4|webm-effect|video-export-effect)-[\w-]+\.js/u.test(request.url())) requests.push(request.url());
    });
    await boot(page);
    await page.getByRole('combobox', { name: 'Format' }).selectOption(format);
    expect(requests).toEqual([]);
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: `Download ${format.toUpperCase()}`, exact: true }).click();
    const download = await pending;
    const filename = testInfo.outputPath(`video.${format}`);
    await download.saveAs(filename);
    expect(download.suggestedFilename()).toContain('effect-video');
    const input = new Input({ source: new BufferSource(await readFile(filename)), formats: ALL_FORMATS });
    try {
      const track = (await input.getPrimaryVideoTrack())!;
      expect(await input.computeDuration()).toBeGreaterThan(0.2);
      expect(await track.getCodec()).toBe(format === 'mp4' ? 'avc' : 'vp9');
      if (format === 'mp4') {
        expect(await track.getDisplayWidth()).toBe(1920);
        expect(await track.getDisplayHeight()).toBe(1080);
        expect((await track.computePacketStats()).packetCount).toBe(12);
      }
    } finally {
      input.dispose();
    }
    expect(requests.length).toBeGreaterThan(0);
    await expect(page.getByText('Video exported · 100%', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0);
  });
  test(`${format} cancellation closes native resources and allows a new export`, async ({ page }) => {
    const downloads: string[] = [];
    page.on('download', (download) => downloads.push(download.suggestedFilename()));
    await boot(page);
    await page.getByRole('combobox', { name: 'Format' }).selectOption(format);
    await holdVideoFrame(page);
    await page.getByRole('button', { name: `Download ${format.toUpperCase()}`, exact: true }).click();
    await expect.poll(async () => (await probe(page)).count).toBe(2);
    // Ownership belongs to the hook, so closing/reopening the popover keeps Cancel available.
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(
      page.getByRole('dialog', { name: 'Export creation' }).getByText('Video export cancelled.', { exact: true }),
    ).toBeVisible();
    await expect
      .poll(() => probe(page))
      .toMatchObject({ active: 0, canvasesReleased: true, tracksReleased: true, encodersReleased: true });
    expect(downloads).toEqual([]);
    await page.evaluate(() => (window as unknown as { videoProbe: { resume: () => void } }).videoProbe.resume());
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: `Download ${format.toUpperCase()}`, exact: true }).click();
    await pending;
    expect(downloads).toHaveLength(1);
    await expect(page.getByText('Video exported · 100%', { exact: true })).toBeVisible();
  });
}

test('cancelling a pending MP4 import cannot start an encoder or download later', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let loading = false;
  await page.route(/\/assets\/mp4-[\w-]+\.js/u, async (route) => {
    loading = true;
    await gate;
    await route.continue();
  });
  const downloads: string[] = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));
  await boot(page);
  await page.getByRole('combobox', { name: 'Format' }).selectOption('mp4');
  await page.getByRole('button', { name: 'Download MP4', exact: true }).click();
  await expect.poll(() => loading).toBe(true);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Export creation' }).getByText('Video export cancelled.', { exact: true }),
  ).toBeVisible();
  release();
  expect(downloads).toEqual([]);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download MP4', exact: true }).click();
  await pending;
  expect(downloads).toHaveLength(1);
});
