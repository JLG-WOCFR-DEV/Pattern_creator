import { expect, type Download, type Page } from '@playwright/test';

export async function clearAppStorage(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('pattern-creator-onboarding:v1', 'done');
    } catch {
      // ignore
    }
  });
}

export async function openApp(
  page: Page,
  options: {
    mobile?: boolean;
    /** Compact layouts only: land on Preview instead of Controls. */
    compactView?: 'preview' | 'controls';
  } = {},
) {
  await clearAppStorage(page);
  await page.goto('/');

  // Product breakpoint max-width 800px: Preview hides the sidebar.
  const width = page.viewportSize()?.width ?? 1280;
  const isCompact = options.mobile || width <= 800;
  const compactView = options.compactView ?? 'controls';

  if (isCompact) {
    await expect(page.getByRole('navigation', { name: 'Mobile workspace view' })).toBeVisible();
    await expect(page.locator('#main-content svg').first()).toBeVisible();
    if (compactView === 'preview') {
      await page.getByRole('button', { name: 'Preview', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Preview', exact: true })).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#main-content svg').first()).toBeVisible();
      return;
    }
    await page.getByRole('button', { name: 'Controls', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Controls', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Pattern Creator')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
    return;
  }

  await expect(page.getByText('Pattern Creator')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
  await expect(page.locator('#main-content svg').first()).toBeVisible();
}

/**
 * Look thumbnails are drawn when the browser is idle, with the same images and canvases as an export.
 * Wait for them before counting or holding an export's own resources.
 */
export async function waitForLookThumbnails(page: Page) {
  const looks = page.locator('[id^="look-option-"]');
  await expect(looks.first()).toBeAttached();
  await expect(looks.filter({ hasNot: page.locator('img') })).toHaveCount(0, { timeout: 20_000 });
}

/** Presses and releases a slider thumb wherever it is at that instant, even while it plays. */
export async function grabThumb(page: Page, control: string) {
  const onThumb = await page.evaluate((selector) => {
    const slider = document.querySelector(selector)!;
    const thumb = slider.querySelector('input')!.parentElement!;
    const { x, y, width, height } = thumb.getBoundingClientRect();
    const point = { clientX: x + width / 2, clientY: y + height / 2 };
    const target = document.elementFromPoint(point.clientX, point.clientY)!;
    const press = { ...point, bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' };
    target.dispatchEvent(new PointerEvent('pointerdown', { ...press, buttons: 1 }));
    target.dispatchEvent(new PointerEvent('pointerup', { ...press, buttons: 0 }));
    return thumb.contains(target);
  }, control);
  expect(onThumb).toBe(true);
}

/** Force light or dark theme via the header toggle. */
export async function setTheme(page: Page, theme: 'light' | 'dark') {
  const html = page.locator('html');
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await html.getAttribute('data-theme');
    if (current === theme) return;
    await page.getByRole('button', { name: /Switch to (dark|light) theme/ }).click();
  }
  await expect(html).toHaveAttribute('data-theme', theme);
}

/** Prefer a fully placed, non-animating canvas for stable screenshots. */
export async function settlePreviewFrame(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Scrubber may be hidden on pure Preview (compact) — only set when present.
  if (
    await scrubber(page)
      .isVisible()
      .catch(() => false)
  ) {
    await setScrubber(page, 1);
  }
  await expect(canvasSvg(page)).toBeVisible();
}

/** Open Brand mode and create a kit so Brand Kit shows filled UI. */
export async function openBrandKitSurface(page: Page) {
  await page.getByRole('button', { name: 'Brand', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Brand kit' })).toBeVisible();
  await page.getByRole('button', { name: 'Create from palette' }).click();
  await expect(page.getByRole('heading', { name: 'Brand kit' })).toBeVisible();
  await page.getByRole('heading', { name: 'Brand kit' }).scrollIntoViewIfNeeded();
}

/** Open Variation Lab comparison surface. */
export async function openVariationLab(page: Page) {
  await page.getByRole('button', { name: 'Compare variants' }).click();
  await expect(page.getByRole('heading', { name: 'Variation Lab' })).toBeVisible();
}

export function canvasSvg(page: Page) {
  return page.locator('#main-content svg').first();
}

export async function canvasSvgMarkup(page: Page): Promise<string> {
  return (await canvasSvg(page).evaluate((node) => node.outerHTML)) ?? '';
}

/** Switch to Motion mode. On compact layouts this lands on Preview, with the transport under the canvas. */
export async function openMotion(page: Page) {
  const width = page.viewportSize()?.width ?? 1280;
  if (width <= 800) await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Workspace mode' })
    .getByRole('button', { name: 'Motion', exact: true })
    .click();
  await expect(transport(page)).toBeVisible();
}

/** Compact layouts: show the Motion inspector (Entrance, Loop, Pixel sequence). */
export async function showMotionInspector(page: Page) {
  const width = page.viewportSize()?.width ?? 1280;
  if (width <= 800) await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Entrance', exact: true })).toBeVisible();
}

export function transport(page: Page) {
  return page.getByRole('region', { name: 'Motion transport' });
}

export function playButton(page: Page) {
  return transport(page).getByRole('button', { name: 'Play', exact: true });
}

export function pauseButton(page: Page) {
  return transport(page).getByRole('button', { name: 'Pause', exact: true });
}

export function scrubber(page: Page) {
  return page.getByRole('slider', { name: 'Playback position' });
}

/** True when the transport playhead sits at the end of the clip (the placed composition). */
export async function playheadAtEnd(page: Page): Promise<boolean> {
  return (await scrubber(page).getAttribute('aria-valuenow')) === '1';
}

type PlaybackFrame = { playhead: number; iconCss: boolean };
declare global {
  interface Window {
    playbackFrames: PlaybackFrame[];
  }
}

/**
 * Records every frame from inside the page. An entrance lasts about a second: on a busy machine
 * it can be over before a check sent from the test arrives.
 */
export async function recordPlayback(page: Page) {
  await expect(scrubber(page)).toBeVisible();
  await page.evaluate(() => {
    window.playbackFrames = [];
    const slider = document.querySelector('.scrubber input')!;
    const record = () => {
      const iconStyle = document.querySelector('.svg-container svg style[data-preview-icon-css="1"]');
      window.playbackFrames.push({
        playhead: Number(slider.getAttribute('aria-valuenow')),
        iconCss: iconStyle !== null && iconStyle.getAttribute('media') !== 'not all',
      });
      requestAnimationFrame(record);
    };
    record();
  });
}

/** Waits for the recorded clip to play to its end, and returns the frames seen on the way. */
export async function playedFrames(page: Page): Promise<PlaybackFrame[]> {
  const moving = () => page.evaluate(() => window.playbackFrames.filter(({ playhead }) => playhead < 1));
  await expect.poll(async () => (await moving()).length, { timeout: 15_000 }).toBeGreaterThan(0);
  await expect.poll(() => playheadAtEnd(page), { timeout: 15_000 }).toBe(true);
  return moving();
}

/** Asserts that no canvas chrome (bar, info, dock, transport) overlaps the artwork. */
export async function expectNothingOverCanvas(page: Page) {
  const boxes = await page.evaluate(() => {
    const rect = (element: Element | null) => {
      // A closed <details> still lays out its hidden content; only what is shown counts.
      if (!element || !element.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })) return null;
      const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
      return width > 0 && height > 0 ? { left, top, right, bottom } : null;
    };
    const main = document.querySelector('#main-content');
    return {
      canvas: rect(main?.querySelector('.svg-container svg') ?? null),
      chrome: [
        ['canvas bar', main?.querySelector('[aria-label="Preview context"]')?.closest('details, div') ?? null],
        ['canvas controls', main?.querySelector('[role="toolbar"][aria-label="Canvas controls"]') ?? null],
        ['info', main?.querySelector('.info-overlay') ?? null],
        ['transport', main?.querySelector('[aria-label="Motion transport"]') ?? null],
      ].map(([name, element]) => ({ name: name as string, box: rect(element as Element | null) })),
    };
  });
  expect(boxes.canvas).not.toBeNull();
  const canvas = boxes.canvas!;
  const overlapping = boxes.chrome
    .filter(({ box }) => box !== null)
    .filter(
      ({ box }) =>
        box!.left < canvas.right - 0.5 &&
        box!.right > canvas.left + 0.5 &&
        box!.top < canvas.bottom - 0.5 &&
        box!.bottom > canvas.top + 0.5,
    )
    .map(({ name }) => name);
  expect(overlapping).toEqual([]);
}

/** Set the Motion transport slider. Base UI thumbs are not native range inputs. */
export async function setScrubber(page: Page, value: number) {
  const slider = scrubber(page);
  await expect(slider).toBeVisible();
  await slider.focus();
  const t = Math.min(1, Math.max(0, value));
  if (t <= 0) {
    await slider.press('Home');
  } else if (t >= 1) {
    await slider.press('End');
  } else {
    const control = page.locator('.scrubber');
    const box = await control.boundingBox();
    if (!box) throw new Error('Playback position slider has no box');
    const pad = 8;
    await control.click({
      position: {
        x: pad + t * Math.max(1, box.width - pad * 2),
        y: box.height / 2,
      },
    });
  }
}

export async function readSeed(page: Page): Promise<string> {
  const seedButton = page.locator('button[title="Copy seed"]');
  await expect(seedButton).toBeVisible();
  return ((await seedButton.textContent()) ?? '').trim();
}

export async function showMobilePreview(page: Page) {
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Preview', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#main-content svg').first()).toBeVisible();
}

export async function showMobileControls(page: Page) {
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Controls', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
}

/** Enable the Seamless Texture usage preset from the Create look cards. */
export async function applySeamlessTexturePreset(page: Page) {
  // Look cards use lookLabel "Tile" for seamless-texture.
  await page.getByRole('option', { name: 'Tile', exact: true }).click();
  await expect(page.getByRole('option', { name: 'Tile', exact: true })).toHaveAttribute('aria-selected', 'true');
}

/** Apply Soft Dawn look (gradient atmosphere) from Create look cards. */
export async function applySoftDawnLook(page: Page) {
  await page.getByRole('option', { name: 'Dawn', exact: true }).click();
  await expect(page.getByRole('option', { name: 'Dawn', exact: true })).toHaveAttribute('aria-selected', 'true');
}

/** Apply Sunset Story look from Create look cards. */
export async function applySunsetLook(page: Page) {
  await page.getByRole('option', { name: 'Sunset', exact: true }).click();
  await expect(page.getByRole('option', { name: 'Sunset', exact: true })).toHaveAttribute('aria-selected', 'true');
}

/** Open the stable export panel and optionally choose its format. */
export async function openExportFormat(page: Page, format?: string) {
  const panel = page.getByRole('dialog', { name: 'Export creation' });
  const trigger = page.getByRole('button', { name: 'Export', exact: true });
  // The departing popup can stay visible for a frame after Close. Use its open state.
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeVisible();
  if (format) {
    const select = panel.getByLabel('Format', { exact: true });
    await select.selectOption(format);
    await expect(select).toHaveValue(format);
  }
}
export async function downloadFormat(page: Page, format: string) {
  await openExportFormat(page, format);
  const label = format === 'project' ? 'project' : format === 'animated-svg' ? 'animated SVG' : format.toUpperCase();
  await page.getByRole('button', { name: `Download ${label}`, exact: true }).click();
}
export async function openMoreExportFormats(page: Page) {
  await openExportFormat(page);
}

/** Enable seamless via usage preset and reveal export controls that depend on it. */
export async function ensureSeamlessEnabled(page: Page) {
  await applySeamlessTexturePreset(page);
  // CSS/WebP actions sit under the collapsed "More formats" disclosure.
  await openMoreExportFormats(page);
  await expect(page.getByRole('button', { name: 'Copy CSS' })).toBeVisible({ timeout: 8_000 });
}

/** Click an export control and assert a real browser download is produced. */
export async function expectDownload(
  page: Page,
  trigger: () => Promise<void>,
  options: {
    suggestedName?: RegExp;
    minBytes?: number;
    contentTypeIncludes?: string;
    /** Raise it for video on engines that render in software. */
    timeout?: number;
  } = {},
): Promise<Download> {
  const downloadPromise = page.waitForEvent('download', { timeout: options.timeout ?? 15_000 });
  await trigger();
  const download = await downloadPromise;

  if (options.suggestedName) {
    expect(download.suggestedFilename()).toMatch(options.suggestedName);
  }

  const path = await download.path();
  expect(path).toBeTruthy();

  // Read stream to ensure the blob actually materialised.
  const stream = await download.createReadStream();
  expect(stream).toBeTruthy();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const bytes = Buffer.concat(chunks);
  expect(bytes.byteLength).toBeGreaterThan(options.minBytes ?? 32);

  // Optional content sniffing for SVG / PNG magic numbers.
  if (options.contentTypeIncludes === 'svg') {
    const head = bytes.subarray(0, 200).toString('utf8');
    expect(head).toMatch(/<svg[\s>]/i);
  }
  if (options.contentTypeIncludes === 'png') {
    // PNG signature: 89 50 4E 47 0D 0A 1A 0A
    expect(bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
  }

  return download;
}
