import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { Input, BufferSource, ALL_FORMATS } from 'mediabunny';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_CONFIG } from '../src/app/app-config.js';
import { wrapConfig } from '../src/templates/config-schema.js';
import type { GeneratorConfig } from '../src/generator/types.js';
import {
  openMotion,
  playButton,
  readSeed,
  scrubber,
  setScrubber,
  setTheme,
  showMotionInspector,
  transport,
} from './helpers.js';

/** Motion mode, Pixel sequence block in view (on compact layouts, the Controls view). */
async function openPixel(page: Page) {
  await openMotion(page);
  await showMotionInspector(page);
  const block = page.getByRole('region', { name: 'Pixel sequence' });
  await block.scrollIntoViewIfNeeded();
  await expect(block.getByRole('grid', { name: 'Pixel composition grid' })).toBeVisible();
  return block;
}

function fixture(compatible = false): GeneratorConfig {
  const config = structuredClone(DEFAULT_CONFIG);
  config.seed = 'pixel-regression';
  config.pixelMotion = {
    enabled: true,
    loop: true,
    fps: 30,
    activeStateId: 'a',
    groups: [
      { id: 'left', name: 'Left', cells: [{ id: 'left-cell', col: 0, row: 0, colorRole: 'accentA' }] },
      { id: 'right', name: 'Right', cells: [{ id: 'right-cell', col: 0, row: 0, colorRole: 'accentB' }] },
    ],
    states: ['a', 'b'].map((id, index) => ({
      id,
      name: index ? 'Finish' : 'Start',
      holdMs: 500,
      transitionMs: 500,
      easing: 'linear',
      stagger: 'together',
      poses: [
        { groupId: 'left', col: index, row: 0, visible: true },
        { groupId: 'right', col: index ? (compatible ? 3 : 4) : 2, row: 0, visible: true },
      ],
    })),
  };
  return config;
}

async function boot(page: Page, config = fixture()) {
  page.on('pageerror', (error) => console.error(error.message));
  await page.goto('/');
  await page.evaluate(
    (stored) => {
      localStorage.clear();
      localStorage.setItem('pattern-creator-onboarding:v1', 'done');
      localStorage.setItem('pattern-creator-config:v8', stored);
    },
    JSON.stringify(wrapConfig(config)),
  );
  await page.reload();
  await expect(page.locator('#main-content svg').first()).toBeVisible();
}

async function documentConfig(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('pattern-creator-config:v8')!).config);
}

test('shared preview survives reload and preserves the recipient draft', async ({ page }) => {
  await boot(page);
  const draft = await documentConfig(page);
  const shared = { ...fixture(), seed: 'shared-review' };
  const hash = Buffer.from(encodeURIComponent(JSON.stringify(wrapConfig(shared)))).toString('base64');
  await page.goto(`/?view=1#${hash}`);
  expect(await readSeed(page)).toBe('shared-review');
  expect((await documentConfig(page)).seed).toBe(draft.seed);
  await page.reload();
  expect(await readSeed(page)).toBe('shared-review');
  expect((await documentConfig(page)).seed).toBe(draft.seed);
  await page.getByRole('button', { name: 'Open in editor' }).click();
  await expect(page).not.toHaveURL(/view=1|#/);
  await page.reload();
  expect(await readSeed(page)).toBe('shared-review');
});

test('pixel repeat toggles its own loop flag', async ({ page }) => {
  await boot(page);
  await openMotion(page);
  const repeat = transport(page).getByRole('button', { name: 'Repeat', exact: true });
  await expect(repeat).toHaveAttribute('aria-pressed', 'true');
  await repeat.click();
  await expect(repeat).toHaveAttribute('aria-pressed', 'false');
  expect((await documentConfig(page)).pixelMotion.loop).toBe(false);
  await repeat.click();
  await expect(repeat).toHaveAttribute('aria-pressed', 'true');
});

test('incompatible grouping refuses without changing the document or Undo', async ({ page }) => {
  await boot(page);
  await openPixel(page);
  await page.getByRole('button', { name: 'Left', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Right', exact: true }).press('Enter');
  const before = await documentConfig(page);
  await page.getByRole('button', { name: 'Group selected', exact: true }).press('Enter');
  await expect(page.getByRole('alert')).toContainText('Finish');
  expect(await documentConfig(page)).toEqual(before);
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

test('failed shared save preserves its link and draft; invalid hashes use the draft', async ({ page }) => {
  await boot(page);
  const draft = await documentConfig(page);
  const shared = { ...fixture(), seed: 'shared-save-failure' };
  // Old unwrapped links still decode.
  const hash = Buffer.from(encodeURIComponent(JSON.stringify(shared))).toString('base64');
  await page.goto(`/?view=1#${hash}`);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'pattern-creator-config:v8') throw new DOMException('Quota exceeded', 'QuotaExceededError');
      original.call(this, key, value);
    };
  });
  await page.getByRole('button', { name: 'Open in editor' }).click();
  await expect(page.getByRole('alert')).toContainText('link is preserved');
  await expect(page).toHaveURL(/view=1#/);
  expect((await documentConfig(page)).seed).toBe(draft.seed);
  await page.reload();
  expect(await readSeed(page)).toBe(shared.seed);
  await page.goto('/?view=1#invalid-document');
  await page.reload();
  expect(await readSeed(page)).toBe(draft.seed);
  await expect(page.getByRole('button', { name: 'Open in editor' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit motion', exact: true })).toBeVisible();
});

test('compatible grouping preserves poses and can Undo and Redo once', async ({ page }) => {
  await boot(page, fixture(true));
  await openPixel(page);
  await page.getByRole('button', { name: 'Left', exact: true }).click();
  await page.getByRole('button', { name: 'Right', exact: true }).click();
  const before = await documentConfig(page);
  await page.getByRole('button', { name: 'Group selected', exact: true }).click();
  const grouped = await documentConfig(page);
  expect(grouped.pixelMotion.groups).toHaveLength(1);
  expect(grouped.pixelMotion.groups[0].cells.map((cell: { colorRole: string }) => cell.colorRole)).toEqual([
    'accentA',
    'accentB',
  ]);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await documentConfig(page)).toEqual(before);
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  expect(await documentConfig(page)).toEqual(grouped);
});

test('state selection stops playback and scrubbing reaches the non-looping last pose at 100%', async ({ page }) => {
  const config = fixture();
  config.pixelMotion.loop = false;
  await boot(page, config);
  await openMotion(page);
  // A sequence shows its state track in the transport; seed slideshows do not apply to it.
  await expect(transport(page).getByRole('group', { name: 'Sequence states' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Slideshow', exact: true })).toHaveCount(0);
  await playButton(page).click();
  await expect(transport(page).getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  const finish = transport(page).getByRole('button', { name: /^Finish Hold/ });
  await finish.click();
  await expect(playButton(page)).toBeVisible();
  const rendered = page.locator('#main-content svg [data-pixel-cell-id="left-cell"]').first();
  await expect(rendered).not.toHaveAttribute('x', '0.000');
  const lastPosition = await rendered.getAttribute('x');
  await transport(page)
    .getByRole('button', { name: /^Start Hold/ })
    .click();
  await expect(rendered).toHaveAttribute('x', '0.000');
  const slider = scrubber(page);
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuenow', '1');
  await expect(rendered).toHaveAttribute('x', lastPosition!);
  await slider.press('Home');
  await expect(rendered).toHaveAttribute('x', '0.000');
  await transport(page).getByRole('button', { name: 'Repeat', exact: true }).click();
  await slider.press('End');
  await expect(rendered).toHaveAttribute('x', '0.000');
});

async function gridPoint(page: Page, row: number, col: number) {
  const cell = page.getByRole('gridcell', { name: new RegExp(`^Row ${row}, column ${col},`) });
  await cell.scrollIntoViewIfNeeded();
  const box = await cell.boundingBox();
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
}

test('interpolated strokes have one Undo, Escape rolls back and interrupted strokes commit', async ({ page }) => {
  await boot(page);
  await openPixel(page);
  const before = await documentConfig(page);
  const from = await gridPoint(page, 2, 1);
  const to = await gridPoint(page, 2, 4);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y);
  await page.mouse.up();
  const after = await documentConfig(page);
  expect(after.pixelMotion.groups.at(-1).cells).toHaveLength(4);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await documentConfig(page)).toEqual(before);
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await documentConfig(page)).toEqual(before);
  // Escape cancels the stroke, never the editor.
  await expect(page.getByRole('grid', { name: 'Pixel composition grid' })).toBeVisible();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.mouse.up();
  expect((await documentConfig(page)).pixelMotion.groups.at(-1).cells).toHaveLength(4);
  await page.getByRole('button', { name: 'Erase', exact: true }).click();
  // The inspector may scroll to show the tool row: measure the cells again.
  const eraseFrom = await gridPoint(page, 2, 1);
  const eraseTo = await gridPoint(page, 2, 4);
  await page.mouse.move(eraseFrom.x, eraseFrom.y);
  await page.mouse.down();
  await page.mouse.move(eraseTo.x, eraseTo.y);
  await page.mouse.up();
  expect((await documentConfig(page)).pixelMotion.groups).toHaveLength(2);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect((await documentConfig(page)).pixelMotion.groups.at(-1).cells).toHaveLength(4);
});

test('keyboard drawing, zoom and Pan work without changing the document while panning', async ({ page }) => {
  await boot(page);
  await openPixel(page);
  const cell = page.getByRole('gridcell', { name: 'Row 2, column 1, empty' });
  await cell.focus();
  await cell.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('gridcell', { name: 'Row 2, column 2, filled' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await expect(page.getByRole('gridcell', { name: 'Row 3, column 2, filled' })).toBeFocused();
  const { cols, rows } = (await documentConfig(page)).grid;
  for (const [row, col, arrow] of [
    [1, 3, 'ArrowUp'],
    [rows, 3, 'ArrowDown'],
    [2, 1, 'ArrowLeft'],
    [2, cols, 'ArrowRight'],
  ] as const) {
    const edge = page.getByRole('gridcell', { name: new RegExp(`^Row ${row}, column ${col},`) });
    await edge.focus();
    await edge.press(arrow);
    await expect(edge).toBeFocused();
  }
  await page.getByRole('combobox', { name: 'Pixel zoom' }).selectOption('4');
  const zoomed = page.getByRole('gridcell', { name: 'Row 1, column 1, filled' });
  expect((await zoomed.boundingBox())!.width).toBe(176);
  await page.getByRole('button', { name: 'Pan', exact: true }).click();
  const before = await documentConfig(page);
  const grid = page.getByRole('grid', { name: 'Pixel composition grid' });
  const box = await grid.boundingBox();
  await page.mouse.move(box!.x + 250, box!.y + 100);
  await page.mouse.down();
  await page.mouse.move(box!.x + 80, box!.y + 60);
  await page.mouse.up();
  expect(await grid.evaluate((node) => node.parentElement!.scrollLeft)).toBeGreaterThan(0);
  expect(await documentConfig(page)).toEqual(before);
});

test('reduced motion keeps pixel playback stopped', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page);
  await openMotion(page);
  await playButton(page).click();
  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(transport(page)).toContainText('Reduced motion is on');
});

test('video progress survives popover closure, cancels cleanly and snapshots a relaunched export', async ({ page }) => {
  const config = fixture();
  config.pixelMotion.states[0]!.holdMs = 7000;
  await boot(page, config);
  const downloads: string[] = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('webm');
  await page.getByRole('button', { name: 'Download WEBM', exact: true }).click();
  const progress = page.getByRole('progressbar', { name: 'Video export progress' });
  await expect.poll(() => progress.getAttribute('value')).not.toBe('0');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  await mkdir('output/playwright/pixel-studio', { recursive: true });
  await page.screenshot({ path: 'output/playwright/pixel-studio/export-progress.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Export creation' }).getByText('Video export cancelled.', { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: 'output/playwright/pixel-studio/export-cancelled.png', animations: 'disabled' });
  expect(downloads).toEqual([]);
  const finished = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download WEBM', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect.poll(() => readSeed(page)).not.toBe(config.seed);
  const download = await finished;
  expect(download.suggestedFilename()).toContain(config.seed);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByText('Video exported · 100%', { exact: true })).toBeVisible();
  await mkdir('output/playwright/pixel-studio', { recursive: true });
  await download.saveAs('output/playwright/pixel-studio/sequence.webm');
});

test('MP4 loads only on export and encodes all six seconds in H.264 at 1080p and 30 fps', async ({ page }) => {
  test.setTimeout(90_000);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const config = fixture();
  config.pixelMotion.loop = false;
  config.pixelMotion.states[0]!.holdMs = 3000;
  config.pixelMotion.states[1]!.holdMs = 2500;
  await boot(page, config);
  const isMp4 = (url: string) => /mediabunny|\/animation\/mp4\.ts|\/mp4-[\w-]+\.js/.test(url);
  expect(requests.filter(isMp4)).toEqual([]);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('mp4');
  expect(requests.filter(isMp4)).toEqual([]);
  const downloaded: string[] = [];
  page.on('download', (item) => downloaded.push(item.suggestedFilename()));
  await page.getByRole('button', { name: 'Download MP4', exact: true }).click();
  const progress = page.getByRole('progressbar', { name: 'Video export progress' });
  await expect.poll(async () => Number(await progress.getAttribute('value'))).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Download MP4', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Export creation' }).getByText('Video export cancelled.', { exact: true }),
  ).toBeVisible();
  expect(downloaded).toEqual([]);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download MP4', exact: true }).click();
  const download = await pending;
  expect(requests.some(isMp4)).toBe(true);
  await writeFile(
    'output/playwright/pixel-studio/mp4-loading.json',
    `${JSON.stringify({ beforeExport: 0, beforeFormatSelection: 0, afterExport: requests.filter(isMp4).map((url) => new URL(url).pathname) }, null, 2)}\n`,
  );
  await mkdir('output/playwright/pixel-studio', { recursive: true });
  const filename = 'output/playwright/pixel-studio/sequence.mp4';
  await download.saveAs(filename);
  const bytes = await readFile(filename);
  const input = new Input({ source: new BufferSource(bytes), formats: ALL_FORMATS });
  const track = (await input.getPrimaryVideoTrack())!;
  const metadata = {
    codec: await track.getCodec(),
    codecString: await track.getCodecParameterString(),
    width: await track.getDisplayWidth(),
    height: await track.getDisplayHeight(),
    duration: await input.computeDuration(),
    stats: await track.computePacketStats(),
    frameRate: await track.computeFrameRateMetrics(),
  };
  expect(metadata).toMatchObject({ codec: 'avc', width: 1920, height: 1080, duration: 6 });
  expect(metadata.stats.packetCount).toBe(180);
  expect(metadata.frameRate.underlyingFrameRate).toBe(30);
  input.dispose();
  await writeFile('output/playwright/pixel-studio/video-metadata.json', `${JSON.stringify(metadata, null, 2)}\n`);
  const frames = await page.evaluate(async (data) => {
    const video = document.createElement('video');
    video.muted = true;
    const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('Downloaded MP4 cannot be decoded'));
    });
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d')!;
    const results: string[] = [];
    for (const time of [0.1, 3.25, 5.9]) {
      const seeked = new Promise<void>((resolve) => (video.onseeked = () => resolve()));
      video.currentTime = time;
      await seeked;
      context.drawImage(video, 0, 0);
      results.push(canvas.toDataURL('image/png'));
    }
    video.removeAttribute('src');
    video.load();
    return results;
  }, bytes.toString('base64'));
  expect(frames[0]).not.toBe(frames[2]);
  for (const [index, frame] of frames.entries())
    await writeFile(
      `output/playwright/pixel-studio/video-frame-${index}.png`,
      Buffer.from(frame.split(',')[1]!, 'base64'),
    );
  await expect(page.getByText('Video exported · 100%', { exact: true })).toBeVisible();
});

for (const width of [390, 768, 1280, 1920]) {
  test(`pixel editor has usable cells and themed layouts at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width <= 800 ? 900 : 1080 });
    await boot(page);
    const block = await openPixel(page);
    // Docked in the inspector (Controls view on compact layouts): no floating panel, no modal.
    await expect(page.getByRole('dialog', { name: 'Pixel motion' })).toHaveCount(0);
    const bounds = (await block.boundingBox())!;
    if (width <= 800) expect(bounds.width).toBeGreaterThanOrEqual(width - 40);
    const first = page.getByRole('gridcell', { name: 'Row 1, column 1, filled' });
    const cellBox = (await first.boundingBox())!;
    expect(cellBox.width).toBeGreaterThanOrEqual(44);
    expect(cellBox.height).toBeGreaterThanOrEqual(44);
    // The grid grows in height instead of scrolling inside the inspector.
    const grid = page.getByRole('grid', { name: 'Pixel composition grid' });
    expect(await grid.evaluate((node) => node.parentElement!.scrollHeight - node.parentElement!.clientHeight)).toBe(0);
    if (width <= 800) {
      const from = await gridPoint(page, 2, 1);
      const to = await gridPoint(page, 2, 4);
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      expect((await documentConfig(page)).pixelMotion.groups.at(-1).cells).toHaveLength(4);
      await cdp.detach();
    }
    await mkdir('output/playwright/pixel-studio', { recursive: true });
    await page.screenshot({ path: `output/playwright/pixel-studio/editor-${width}-light.png`, animations: 'disabled' });
    // The tool row sits directly above the grid it acts on, inside the same block.
    const tools = (await page.getByRole('toolbar', { name: 'Pixel tools' }).boundingBox())!;
    const gridBox = (await grid.boundingBox())!;
    expect(tools.y + tools.height).toBeLessThanOrEqual(gridBox.y);
    expect(gridBox.y - (tools.y + tools.height)).toBeLessThan(200);
    await page.getByRole('button', { name: /Switch to dark/ }).click();
    await expect(block).toBeVisible();
    await page.screenshot({ path: `output/playwright/pixel-studio/editor-${width}-dark.png`, animations: 'disabled' });
    // Leaving Motion mode puts the editor away; Create keeps only the Motion line.
    await page.getByRole('navigation', { name: 'Workspace mode' }).getByRole('button', { name: 'Create' }).click();
    await expect(block).toHaveCount(0);
  });
}

test('pointer cancellation and lost capture retain the stroke and complete one Undo', async ({ page }) => {
  await boot(page);
  await openPixel(page);
  const before = await documentConfig(page);
  for (const interruption of ['cancel', 'capture'] as const) {
    const from = await gridPoint(page, 2, 1);
    const to = await gridPoint(page, 2, 3);
    await page.getByRole('grid', { name: 'Pixel composition grid' }).evaluate((grid) => {
      grid.parentElement!.addEventListener(
        'pointerdown',
        (event) => (grid.parentElement!.dataset.pointer = String((event as PointerEvent).pointerId)),
        { once: true },
      );
    });
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y);
    await page.getByRole('grid', { name: 'Pixel composition grid' }).evaluate((grid, kind) => {
      const viewport = grid.parentElement!;
      const pointerId = Number(viewport.dataset.pointer);
      if (kind === 'cancel') viewport.dispatchEvent(new PointerEvent('pointercancel', { pointerId, bubbles: true }));
      else viewport.releasePointerCapture(pointerId);
    }, interruption);
    await page.mouse.up();
    expect((await documentConfig(page)).pixelMotion.groups.at(-1).cells).toHaveLength(3);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    expect(await documentConfig(page)).toEqual(before);
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  }
});

test('cancelling a pending MP4 module load prevents a partial download', async ({ page }) => {
  await boot(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let intercepted!: () => void;
  const reached = new Promise<void>((resolve) => {
    intercepted = resolve;
  });
  await page.route(/\/animation\/mp4\.ts|\/mp4-[\w-]+\.js/, async (route) => {
    intercepted();
    await held;
    await route.continue();
  });
  const downloads: string[] = [];
  page.on('download', (item) => downloads.push(item.suggestedFilename()));
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('mp4');
  await page.getByRole('button', { name: 'Download MP4', exact: true }).click();
  await reached;
  await expect(page.getByRole('progressbar', { name: 'Video export progress' })).toHaveAttribute('value', '0');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Export creation' }).getByText('Video export cancelled.', { exact: true }),
  ).toBeVisible();
  const loaded = page.waitForEvent('requestfinished', (request) =>
    /\/animation\/mp4\.ts|\/mp4-[\w-]+\.js/.test(request.url()),
  );
  release();
  await loaded;
  expect(downloads).toEqual([]);
  await expect(page.getByRole('button', { name: 'Download MP4', exact: true })).toBeEnabled();
});

test('the 64th state survives reload with Undo and Redo while a 65th is refused', async ({ page }) => {
  const config = fixture();
  config.pixelMotion.states = Array.from({ length: 63 }, (_, index) => ({
    ...structuredClone(config.pixelMotion.states[index % 2]!),
    id: `state-${index + 1}`,
    name: `State ${index + 1}`,
  }));
  config.pixelMotion.activeStateId = 'state-63';
  await boot(page, config);
  await openPixel(page);
  const before = await documentConfig(page);
  await page.getByRole('button', { name: 'Duplicate', exact: true }).click();
  const full = await documentConfig(page);
  expect(full.pixelMotion.states).toHaveLength(64);
  await expect(page.getByRole('button', { name: 'Duplicate', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Add state', exact: true })).toBeDisabled();
  await expect(page.getByText('A sequence holds at most 64 states.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await documentConfig(page)).toEqual(before);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  expect(await documentConfig(page)).toEqual(full);
  await page.reload();
  expect((await documentConfig(page)).pixelMotion).toEqual(full.pixelMotion);
});

test('invalid timings never reach the document and settle to the persisted value', async ({ page }) => {
  await boot(page);
  await openPixel(page);
  const hold = page.getByRole('spinbutton', { name: 'Hold (ms)' });
  const transition = page.getByRole('spinbutton', { name: 'Transition (ms)' });
  await hold.fill('-1000');
  await expect(hold).toHaveAttribute('aria-invalid', 'true');
  expect((await documentConfig(page)).pixelMotion.states[0].holdMs).toBe(500);
  await hold.blur();
  await expect(hold).toHaveValue('0');
  await transition.fill('');
  await transition.blur();
  await expect(transition).toHaveValue('500');
  await transition.fill('10');
  await transition.blur();
  await expect(transition).toHaveValue('50');
  const settled = (await documentConfig(page)).pixelMotion.states[0];
  expect(settled).toMatchObject({ holdMs: 0, transitionMs: 50 });
  await page.reload();
  expect((await documentConfig(page)).pixelMotion.states[0]).toEqual(settled);
});

test('moving a group stops at the persisted range and the pose survives reload', async ({ page }) => {
  const config = fixture();
  config.pixelMotion.states[0]!.poses[0]!.col = 30;
  await boot(page, config);
  await openPixel(page);
  await page.getByRole('button', { name: 'Left', exact: true }).click();
  const right = page.getByRole('toolbar', { name: 'Move selected group' }).getByRole('button', { name: '→' });
  await right.click();
  await right.click();
  await expect(page.getByRole('alert')).toContainText('edge of the movement range');
  const moved = await documentConfig(page);
  expect(moved.pixelMotion.states[0].poses[0].col).toBe(31);
  await page.reload();
  expect((await documentConfig(page)).pixelMotion).toEqual(moved.pixelMotion);
});

test('MP4 shows the sequence duration and refuses sequences over two minutes', async ({ page }) => {
  const config = fixture();
  config.pixelMotion.loop = false;
  await boot(page, config);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('mp4');
  await expect(page.getByText('1920 × 1080 px · 30 fps · H.264 · 1.5 s', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download MP4', exact: true })).toBeEnabled();

  for (const state of config.pixelMotion.states) state.holdMs = 30_000;
  config.pixelMotion.states = [0, 1, 2, 3, 4].map((index) => ({
    ...structuredClone(config.pixelMotion.states[index % 2]!),
    id: `long-${index}`,
  }));
  config.pixelMotion.activeStateId = 'long-0';
  await boot(page, config);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('mp4');
  await expect(page.getByText(/This sequence lasts 152\.0 s; MP4 export stops at 2 min\./u)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download MP4', exact: true })).toBeDisabled();
});

function emptySequence(): GeneratorConfig {
  return { ...structuredClone(DEFAULT_CONFIG), seed: 'pixel-examples' };
}

const examples = (page: Page) => page.getByRole('group', { name: 'Start from an example' });

test('an example loads, plays, can be edited, undone and exported as MP4', async ({ page }) => {
  test.setTimeout(90_000);
  await boot(page, emptySequence());
  await openPixel(page);
  const before = await documentConfig(page);
  await expect(examples(page).getByRole('button')).toHaveCount(4);
  await examples(page)
    .getByRole('button', { name: /^Orbit/ })
    .press('Enter');

  await expect(examples(page)).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Use the pixel sequence' })).toBeFocused();
  await expect(transport(page).getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await expect(transport(page).getByRole('group', { name: 'Sequence states' }).getByRole('button')).toHaveCount(4);
  await expect(page.locator('#main-content svg [data-pixel-group-id="tile-1"]').first()).toBeAttached();
  const loaded = await documentConfig(page);
  expect(loaded.pixelMotion).toMatchObject({ enabled: true, colorTransition: 'fade' });
  // Only the sequence changed.
  expect({ ...loaded, pixelMotion: before.pixelMotion }).toEqual(before);

  // Halfway through the first turn, the tile is between its two colors.
  await transport(page)
    .getByRole('button', { name: /^Start Hold/ })
    .click();
  const tile = page.locator('#main-content svg [data-pixel-cell-id="tile-1-cell-1"]').first();
  const startColor = await tile.getAttribute('fill');
  await transport(page)
    .getByRole('button', { name: /^Quarter turn Hold/ })
    .click();
  const nextColor = await tile.getAttribute('fill');
  expect(nextColor).not.toBe(startColor);
  await setScrubber(page, 0.16);
  const faded = await tile.getAttribute('fill');
  expect([startColor, nextColor]).not.toContain(faded);
  await page.getByRole('combobox', { name: 'Color change, whole sequence' }).selectOption('cut');
  await expect.poll(() => tile.getAttribute('fill')).not.toBe(faded);
  expect([startColor, nextColor]).toContain(await tile.getAttribute('fill'));
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect.poll(() => tile.getAttribute('fill')).toBe(faded);

  await page.getByRole('button', { name: 'Tile 1', exact: true }).click();
  await page.getByRole('toolbar', { name: 'Move selected group' }).getByRole('button', { name: '→' }).click();
  const edited = await documentConfig(page);
  expect(edited.pixelMotion).not.toEqual(loaded.pixelMotion);
  await page.reload();
  expect((await documentConfig(page)).pixelMotion).toEqual(edited.pixelMotion);

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('mp4');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download MP4', exact: true }).click();
  const bytes = await readFile((await (await pending).path())!);
  const input = new Input({ source: new BufferSource(bytes), formats: ALL_FORMATS });
  expect(await input.computeDuration()).toBeCloseTo(4, 1);
  input.dispose();
});

test('undoing an example brings the examples back; a drawn sequence never offers them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page, emptySequence());
  await openPixel(page);
  const before = await documentConfig(page);
  await examples(page)
    .getByRole('button', { name: /^Burst/ })
    .click();
  await expect(playButton(page)).toHaveAttribute('aria-pressed', 'false');
  expect((await documentConfig(page)).pixelMotion.groups).toHaveLength(17);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await documentConfig(page)).toEqual(before);
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await expect(examples(page)).toBeVisible();

  const cell = page.getByRole('gridcell', { name: 'Row 2, column 1, empty' });
  await cell.focus();
  await cell.press('Enter');
  await expect(examples(page)).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Color change, whole sequence' })).toHaveValue('fade');
});

test('a sequence drawn before 1.6.0 opens with its color cut', async ({ page }) => {
  await boot(page);
  await openPixel(page);
  await expect(examples(page)).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Color change, whole sequence' })).toHaveValue('cut');
  expect((await documentConfig(page)).pixelMotion).not.toHaveProperty('colorTransition');
});

for (const width of [390, 768, 1280, 1920]) {
  test(`examples fit the inspector at ${width}px in both themes`, async ({ page }) => {
    await page.setViewportSize({ width, height: width <= 800 ? 900 : 1080 });
    await boot(page, emptySequence());
    await openPixel(page);
    for (const theme of ['light', 'dark'] as const) {
      await setTheme(page, theme);
      const group = (await examples(page).boundingBox())!;
      for (const card of await examples(page).getByRole('button').all()) {
        const box = (await card.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(group.x - 0.5);
        expect(box.x + box.width).toBeLessThanOrEqual(group.x + group.width + 0.5);
        expect(await card.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
      }
      await examples(page).scrollIntoViewIfNeeded();
      await page.screenshot({ path: `output/playwright/pixel-studio/examples-${width}-${theme}.png` });
    }
  });
}
