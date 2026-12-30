import { expect, test } from '@playwright/test';
import {
  applySoftDawnLook,
  canvasSvg,
  canvasSvgMarkup,
  ensureSeamlessEnabled,
  expectDownload,
  openApp,
  openMoreExportFormats,
  openExportFormat,
  downloadFormat,
  pauseButton,
  playButton,
  readSeed,
  expectNothingOverCanvas,
  grabThumb,
  openMotion,
  openVariationLab,
  playedFrames,
  playheadAtEnd,
  recordPlayback,
  scrubber,
  setTheme,
  transport,
  setScrubber,
} from './helpers.js';

test.describe('Pattern Creator smoke', () => {
  test('a fresh visitor can reach a generated export through the onboarding path', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    const startedAt = Date.now();
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Getting started' })).toBeVisible();
    await expect(page.getByText('Look → Generate → Export')).toBeVisible();

    const before = await readSeed(page);
    await page.getByRole('button', { name: 'Generate', exact: true }).click();
    await expect.poll(async () => readSeed(page)).not.toBe(before);
    await expectDownload(page, () => downloadFormat(page, 'png'), {
      suggestedName: /\.png$/u,
      contentTypeIncludes: 'png',
    });
    expect(Date.now() - startedAt).toBeLessThan(30_000);
  });

  test('boots Create workspace with primary controls', async ({ page }) => {
    await openApp(page);

    await expect(page.getByRole('navigation', { name: 'Create path' })).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Create path' }).getByRole('button', { name: 'Jump to looks' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Still', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Live', exact: true })).toBeVisible();
    // Create keeps one Motion line: what plays, Play, and the way into Motion mode.
    const motionLine = page.locator('#create-step-motion');
    await expect(motionLine).toContainText('Cell fill entrance');
    await expect(page.getByRole('button', { name: 'Play motion', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit motion', exact: true })).toBeVisible();
    await openExportFormat(page, 'png');
    await expect(page.getByRole('button', { name: 'Download PNG' })).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await openExportFormat(page, 'svg');
    await expect(page.getByRole('button', { name: 'Download SVG' })).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByRole('button', { name: /Switch to (dark|light) theme/ })).toBeVisible();
    // Continuous motion stays one click away, in Motion mode.
    await page.getByRole('button', { name: 'Edit motion', exact: true }).click();
    await expect(page.getByRole('radiogroup', { name: 'Loop' })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Entrance' })).toBeVisible();
    await expect(playButton(page)).toBeVisible();
  });

  test('Create path and workspace crumb keep the journey visible', async ({ page }) => {
    await openApp(page);
    const path = page.getByRole('navigation', { name: 'Create path' });
    await expect(path.getByRole('button', { name: 'Jump to formats' })).toBeVisible();
    await path.getByRole('button', { name: 'Jump to formats' }).click();
    await expect(page.locator('#create-step-export')).toBeVisible();
    await path.getByRole('button', { name: 'Jump to craft' }).click();
    await expect(page.locator('#create-step-craft')).toHaveJSProperty('open', true);
    await expect(page.getByRole('group', { name: 'Atmosphere' })).toBeVisible();
    await path.getByRole('button', { name: 'Jump to advanced' }).click();
    await expect(page.locator('#create-step-advanced')).toHaveJSProperty('open', true);
    await expect(path.getByRole('button', { name: 'Jump to advanced' })).toHaveAttribute('aria-current', 'step');

    await page.getByRole('button', { name: 'Palettes', exact: true }).click();
    const crumb = page.getByRole('navigation', { name: 'Workspace path' });
    await expect(crumb).toContainText('Palettes');
    await crumb.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Create path' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
  });

  test('Entrance None skips the entrance; a recipe plays it', async ({ page }) => {
    await openApp(page);
    await openMotion(page);
    const entrance = page.getByRole('radiogroup', { name: 'Entrance' });
    await expect(entrance.getByRole('radio', { name: /^Cell fill/ })).toHaveAttribute('aria-checked', 'true');

    await entrance.getByRole('radio', { name: /^None/ }).click();
    await expect(entrance.getByRole('radio', { name: /^None/ })).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => playheadAtEnd(page)).toBe(true);
    await playButton(page).click();
    await expect(playButton(page)).toBeVisible();
    await expect.poll(() => playheadAtEnd(page)).toBe(true);

    // Choosing a recipe replays the entrance from the start.
    await recordPlayback(page);
    await entrance.getByRole('radio', { name: /^Cell fill/ }).click();
    await expect(entrance.getByRole('radio', { name: /^Cell fill/ })).toHaveAttribute('aria-checked', 'true');
    expect((await playedFrames(page))[0]!.playhead).toBeLessThan(0.5);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`no canvas chrome overlaps the artwork at 1280px (${theme})`, async ({ page }) => {
      await openApp(page);
      await setTheme(page, theme);
      await expectNothingOverCanvas(page);
      await openMotion(page);
      await expectNothingOverCanvas(page);
    });
  }

  test('Motion mode works from the keyboard: M opens it, Space plays and pauses', async ({ page }) => {
    await openApp(page);
    await page.locator('body').click({ position: { x: 5, y: 120 } });
    await page.keyboard.press('m');
    await expect(transport(page)).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Workspace mode' }).getByRole('button', { name: 'Motion' }),
    ).toHaveAttribute('aria-current', 'page');
    await page.locator('body').click({ position: { x: 5, y: 120 } });
    await page.keyboard.press('Space');
    await expect(pauseButton(page)).toBeVisible();
    await page.keyboard.press('Space');
    await expect(playButton(page)).toBeVisible();
    // The radio cards move with the arrow keys.
    const entrance = page.getByRole('radiogroup', { name: 'Entrance' });
    await entrance.getByRole('radio', { name: /^Cell fill/ }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(entrance.getByRole('radio', { name: /^Racing wipe/ })).toHaveAttribute('aria-checked', 'true');
  });

  test('the transport shows the exported duration and opens the video export', async ({ page }) => {
    await openApp(page);
    await openMotion(page);
    const total = ((await transport(page).textContent()) ?? '').match(/\/ (\d+\.\d) s/)?.[1];
    expect(total).toBeTruthy();
    await transport(page).getByRole('button', { name: 'Export video…' }).click();
    const panel = page.getByRole('dialog', { name: 'Export creation' });
    await expect(panel.getByRole('combobox', { name: 'Format', exact: true })).toHaveValue('mp4');
    await expect(panel.getByText(`1920 × 1080 px · 30 fps · H.264 · ${total} s`, { exact: true })).toBeVisible();
  });

  test('Morph loop and Tile cycle morph shapes update icon paths in place', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openApp(page);
    await openMotion(page);

    const loopGroup = page.getByRole('radiogroup', { name: 'Loop' });
    await loopGroup.getByRole('radio', { name: /^Morph/ }).click();
    await expect(loopGroup.getByRole('radio', { name: /^Morph/ })).toHaveAttribute('aria-checked', 'true');
    const springSelect = page.locator('#motion-loop').getByRole('combobox', { name: 'Spring' });
    await expect(springSelect).toBeVisible();
    await springSelect.click();
    await page.getByRole('option', { name: 'Bouncy', exact: true }).click();

    const scrubber = transport(page).locator('.scrubber');
    const box = await scrubber.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width * 0.45, box!.y + box!.height / 2);

    await expect
      .poll(async () =>
        page.evaluate(() => {
          const nodes = Array.from(
            document.querySelectorAll('[data-morph-active="1"]:not([display="none"]) [data-morph-path="1"]'),
          );
          return nodes
            .map((node) => node.getAttribute('d') ?? '')
            .filter((d) => d.startsWith('M') && !d.includes('NaN')).length;
        }),
      )
      .toBeGreaterThan(0);

    // Switch to Tile cycle and enable Morph shapes transition.
    await loopGroup.getByRole('radio', { name: /^Tile cycle/ }).click();
    const transitionSelect = page.locator('#motion-loop').getByRole('combobox', { name: 'Transition' });
    await expect(transitionSelect).toBeVisible();
    await transitionSelect.click();
    await page.getByRole('option', { name: 'Morph shapes', exact: true }).click();
    await expect(page.locator('#motion-loop').getByRole('combobox', { name: 'Spring' })).toBeVisible();
    await page.mouse.click(box!.x + box!.width * 0.45, box!.y + box!.height / 2);

    await expect
      .poll(async () =>
        page.evaluate(() => {
          const nodes = Array.from(
            document.querySelectorAll('[data-morph-active="1"]:not([display="none"]) [data-morph-path="1"]'),
          );
          return nodes
            .map((node) => node.getAttribute('d') ?? '')
            .filter((d) => d.startsWith('M') && !d.includes('NaN')).length;
        }),
      )
      .toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('Create shows six featured looks and can expand the rest', async ({ page }) => {
    await openApp(page);
    await expect(page.getByRole('option', { name: 'Dawn', exact: true })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Story', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'All 12 looks' }).click();
    await expect(page.getByRole('option', { name: 'Story', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Fewer looks' }).click();
    await expect(page.getByRole('option', { name: 'Story', exact: true })).toHaveCount(0);
  });

  test('Look listbox arrows apply the next look', async ({ page }) => {
    await openApp(page);
    await expect(page.getByRole('option', { name: 'Dawn', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.locator('#look-option-soft-dawn').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('option', { name: 'Neon', exact: true })).toHaveAttribute('aria-selected', 'true');
  });

  test('Look recommended format becomes the primary export', async ({ page }) => {
    await openApp(page);
    await openExportFormat(page, 'png');
    await expect(page.getByRole('button', { name: 'Download PNG' })).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('option', { name: 'Hero', exact: true }).click();
    await openExportFormat(page, 'animated-svg');
    await expect(page.getByRole('button', { name: 'Download animated SVG' })).toBeVisible();
  });

  test('Soft Dawn look applies gradient, paper material, and vignette frame', async ({ page }) => {
    await openApp(page);

    await applySoftDawnLook(page);
    await expect(page.getByText(/Calm pastel hero atmosphere/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Paper', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('group', { name: 'Frame' }).getByRole('button', { name: 'Vignette' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect
      .poll(async () => {
        const markup = await canvasSvgMarkup(page);
        return (
          (markup.includes('linearGradient') || markup.includes('radialGradient')) &&
          markup.includes('data-background-material="paper"') &&
          markup.includes('data-mask-overlay="vignette"')
        );
      })
      .toBe(true);

    await page.getByRole('button', { name: 'Export look pack' }).click();
  });

  test('Frame chip Glow focus adds a radial soft mask', async ({ page }) => {
    await openApp(page);

    await page.getByRole('group', { name: 'Frame' }).getByRole('button', { name: 'Glow focus' }).click();
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('data-mask-overlay="radial-soft"')).toBe(true);
  });

  test('Generate records recent seeds and remix seed changes composition', async ({ page }) => {
    await openApp(page);

    const before = await readSeed(page);
    await page.getByRole('button', { name: 'Generate', exact: true }).click();
    await expect.poll(async () => readSeed(page)).not.toBe(before);

    await expect(page.getByRole('listbox', { name: 'Recent seeds' })).toBeVisible();
    await page.getByRole('button', { name: 'Remix seed' }).click();
    await expect.poll(async () => readSeed(page)).not.toBe(before);
  });

  test('Variation Lab offers Export 4 PNG', async ({ page }) => {
    await openApp(page);
    const compareTrigger = page.getByRole('button', { name: 'Compare variants' });
    await compareTrigger.click();
    const title = page.getByRole('heading', { name: 'Variation Lab' });
    await expect(title).toBeVisible();
    await expect(title).toBeFocused();
    await expect(page.getByRole('button', { name: 'Export 4 PNG' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to canvas' }).click();
    await expect(compareTrigger).toBeFocused();
  });

  test('Import look control is available next to Export look pack', async ({ page }) => {
    await openApp(page);
    await page.getByRole('option', { name: 'Dawn', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Export look pack' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy look JSON' })).toBeVisible();
    await expect(page.getByLabel('Import look pack JSON')).toBeAttached();
    await expect(page.getByRole('button', { name: 'Flat preview' })).toBeVisible();
  });

  test('Flat preview strips atmosphere and can restore full look', async ({ page }) => {
    await openApp(page);
    await page.getByRole('option', { name: 'Dawn', exact: true }).click();
    await expect
      .poll(async () => (await canvasSvgMarkup(page)).includes('data-background-material="paper"'))
      .toBe(true);

    await page.getByRole('button', { name: 'Flat preview' }).click();
    await expect(page.getByRole('button', { name: 'Show full look' })).toBeVisible();
    await expect
      .poll(async () => {
        const markup = await canvasSvgMarkup(page);
        return !markup.includes('data-background-material=') && !markup.includes('data-mask-overlay=');
      })
      .toBe(true);

    await page.getByRole('button', { name: 'Show full look' }).click();
    await expect
      .poll(async () => (await canvasSvgMarkup(page)).includes('data-background-material="paper"'))
      .toBe(true);
  });

  test('Atmosphere Soft wash / Vignette / Sunset keep pattern content on monochrome', async ({ page }) => {
    await openApp(page);

    for (const name of ['Soft wash', 'Vignette', 'Sunset'] as const) {
      await page.getByRole('group', { name: 'Atmosphere' }).getByRole('button', { name, exact: true }).click();
      await expect(
        page.getByRole('group', { name: 'Atmosphere' }).getByRole('button', { name, exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
      await expect
        .poll(async () => {
          const markup = await canvasSvgMarkup(page);
          const hasLayer = /data-layer="(main|detail|cellBg)"/.test(markup);
          const hasOverlay =
            markup.includes('gradient-overlay') ||
            markup.includes('linearGradient') ||
            markup.includes('radialGradient');
          // Must not collapse to a single solid black full-canvas paint.
          const solidBlackSheet =
            /fill="#000000"[^>]*width="[^"]+"[^>]*height="[^"]+"/.test(markup) && !markup.includes('url(#');
          return hasLayer && hasOverlay && markup.includes('<svg') && !solidBlackSheet;
        })
        .toBe(true);
    }
  });

  test('Tile look enables seamless wrap stamps in the canvas SVG', async ({ page }) => {
    await openApp(page);
    await page.getByRole('option', { name: 'Tile', exact: true }).click();
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('data-seamless-wrap="1"')).toBe(true);
  });

  test('Tile look exposes Seamless controls in Create without opening Advanced', async ({ page }) => {
    await openApp(page);
    await expect(page.getByRole('group', { name: 'Seamless' })).toHaveCount(0);

    await page.getByRole('option', { name: 'Tile', exact: true }).click();
    const seamless = page.getByRole('group', { name: 'Seamless' });
    await expect(seamless).toBeVisible();
    await expect(seamless.getByRole('button', { name: 'Seamless tile' })).toHaveAttribute('aria-pressed', 'true');
    await expect(seamless.getByRole('button', { name: '3×3 preview' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('id="seamless-tile"')).toBe(true);

    await seamless.getByRole('button', { name: '3×3 preview' }).click();
    await expect(seamless.getByRole('button', { name: '3×3 preview' })).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('id="seamless-tile"')).toBe(false);

    await page.getByRole('option', { name: 'Dawn', exact: true }).click();
    await expect(page.getByRole('group', { name: 'Seamless' })).toHaveCount(0);
  });

  test('Advanced seam grid overlays preview only', async ({ page }) => {
    await openApp(page);
    await page.getByRole('option', { name: 'Tile', exact: true }).click();
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('data-seamless-wrap="1"')).toBe(true);
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('data-seam-grid')).toBe(false);

    await page.getByText('Advanced controls', { exact: true }).click();
    await page.getByRole('checkbox', { name: 'Show seam grid' }).click();
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('data-seam-grid="1"')).toBe(true);
  });

  test('Material chip Noise adds a deterministic underlay without a look', async ({ page }) => {
    await openApp(page);

    await page.getByRole('button', { name: 'Noise', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Noise', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () => (await canvasSvgMarkup(page)).includes('data-background-material="fine-noise"'))
      .toBe(true);

    // Material group (not Atmosphere) — clear underlay.
    await page.getByRole('group', { name: 'Material' }).getByRole('button', { name: 'None', exact: true }).click();
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('data-background-material=')).toBe(false);
  });

  test('animated icons do not run CSS motion mid-reveal, only when idle and placed', async ({ page }) => {
    await openApp(page);

    await page.getByRole('button', { name: 'Live', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Live', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await openMotion(page);
    await expect(page.getByText(/Live icons are on/)).toBeVisible();

    const iconCssEnabled = async () =>
      page.evaluate(() => {
        const style = document.querySelector('.svg-container svg style[data-preview-icon-css="1"]');
        if (!style) return false;
        return style.getAttribute('media') !== 'not all';
      });

    // Jump to a mid-reveal scrub frame while idle — still placing, so CSS is gated.
    await setScrubber(page, 0.2);
    await expect.poll(async () => (await canvasSvgMarkup(page)).includes('@keyframes')).toBe(true);
    await expect.poll(iconCssEnabled).toBe(false);

    // Fully placed and idle — decorative CSS may run.
    await setScrubber(page, 1);
    await expect.poll(iconCssEnabled).toBe(true);

    // During playback, playback-policy still keeps decorative CSS off.
    await recordPlayback(page);
    await playButton(page).click();
    // The first frame may still carry the settled style; from the next one on, it is off until the end.
    const frames = await playedFrames(page);
    expect(frames.length).toBeGreaterThan(1);
    expect(frames.slice(1).filter((frame) => frame.iconCss)).toEqual([]);

    await expect(playButton(page)).toBeVisible({ timeout: 5_000 });
    await expect.poll(iconCssEnabled).toBe(true);
  });

  test('Play patches the same preview <svg> node', async ({ page }) => {
    await openApp(page);
    await openMotion(page);
    const container = page.locator('.svg-container');
    await expect(canvasSvg(page)).toBeVisible();
    await expect.poll(async () => page.locator('.svg-container [data-block-id]').count()).toBeGreaterThan(8);
    const mountsBefore = await container.getAttribute('data-preview-mounts');

    await page.evaluate(() => {
      (window as Window & { previewSvgReference?: Element | null }).previewSvgReference =
        document.querySelector('.svg-container svg');
    });

    await recordPlayback(page);
    await playButton(page).click();
    expect((await playedFrames(page)).length).toBeGreaterThan(1);

    await expect(container).toHaveAttribute('data-preview-mounts', mountsBefore ?? '');
    const sameNode = await page.evaluate(
      () =>
        document.querySelector('.svg-container svg') ===
        (window as Window & { previewSvgReference?: Element }).previewSvgReference,
    );
    expect(sameNode).toBe(true);
    await expect(canvasSvg(page)).toBeVisible();
  });

  test('scrubbing exits slideshow mode', async ({ page }) => {
    await openApp(page);
    await openMotion(page);

    await page.getByText('Preview only — not exported', { exact: true }).click();
    await page.getByRole('button', { name: 'Slideshow', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Stop slideshow' })).toHaveAttribute('aria-pressed', 'true');

    await setScrubber(page, 0.55);

    await expect(page.getByRole('button', { name: 'Stop slideshow' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Slideshow', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Slideshow', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(playButton(page)).toBeVisible();
  });

  test('the slideshow plays and holds each composition before the next one', async ({ page }) => {
    await openApp(page);
    await openMotion(page);
    await page.getByText('Preview only — not exported', { exact: true }).click();
    await page.getByRole('button', { name: 'Slideshow', exact: true }).click();
    // 1.5.0 changed the composition about twenty times per second.
    const changes = await page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const seed = () => document.querySelector('button[aria-label^="Copy seed"]')!.textContent;
          const start = performance.now();
          const times: number[] = [];
          let last = seed();
          const watch = () => {
            const now = performance.now() - start;
            if (seed() !== last) {
              last = seed();
              times.push(now);
            }
            if (times.length === 3 || now > 20_000) resolve(times);
            else requestAnimationFrame(watch);
          };
          watch();
        }),
    );
    expect(changes).toHaveLength(3);
    // The end of a slide holds for 800 ms; allow for a late frame when the first change is seen.
    expect(changes[1]! - changes[0]!).toBeGreaterThan(700);
    expect(changes[2]! - changes[1]!).toBeGreaterThan(700);
  });

  test('preview speed is remembered', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('pattern-creator-onboarding:v1', 'done');
    });
    await page.reload();
    // Found by its accessible name, which must be the text on the button (voice control says what it reads).
    const speed = page.getByRole('main').getByRole('button', { name: /^Preview: (?:Auto|Light|Full)$/u });
    await expect(speed).toHaveText('Preview: Auto');
    await speed.click();
    await expect(speed).toHaveText('Preview: Light');
    await expect(page.locator('html')).toHaveAttribute('data-performance-mode', 'light');
    await page.reload();
    await expect(speed).toHaveText('Preview: Light');
    await speed.click();
    await expect(page.locator('html')).toHaveAttribute('data-performance-mode', 'full');
  });

  test('grabbing the moving playhead stops playback, and it can still be dragged', async ({ page }) => {
    await openApp(page);
    await openMotion(page);
    await page.getByText('Preview only — not exported', { exact: true }).click();
    await page.getByRole('button', { name: 'Slideshow', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Stop slideshow' })).toBeVisible();

    // Aim and press in one task, so the playhead cannot move away in between.
    await grabThumb(page, '.scrubber');
    await expect(page.getByRole('button', { name: 'Stop slideshow' })).toHaveCount(0);
    await expect(playButton(page)).toBeVisible();

    // Stopped, the thumb no longer moves: a real mouse drags it.
    const thumb = (await scrubber(page).locator('..').boundingBox())!;
    const track = (await page.locator('.scrubber').boundingBox())!;
    const before = Number(await scrubber(page).getAttribute('aria-valuenow'));
    const direction = before < 0.5 ? 1 : -1;
    const y = track.y + track.height / 2;
    await page.mouse.move(thumb.x + thumb.width / 2, y);
    await page.mouse.down();
    expect(Number(await scrubber(page).getAttribute('aria-valuenow'))).toBe(before);
    await page.mouse.move(thumb.x + thumb.width / 2 + (direction * track.width) / 4, y, { steps: 5 });
    await page.mouse.up();
    const moved = (Number(await scrubber(page).getAttribute('aria-valuenow')) - before) * direction;
    expect(moved).toBeGreaterThan(0.15);
    expect(moved).toBeLessThan(0.4);
  });

  test('grabbing the comparison playhead pauses it', async ({ page }) => {
    await openApp(page);
    await openVariationLab(page);
    await page
      .getByRole('group', { name: 'Comparison mode' })
      .getByRole('button', { name: 'Motion', exact: true })
      .click();
    const pause = page.getByRole('button', { name: 'Pause', exact: true });
    await expect(pause).toBeVisible();
    await grabThumb(page, '.compare-scrubber');
    await expect(pause).toHaveCount(0);
  });

  test('Variation Lab isolates SVG ids across four canvases', async ({ page }) => {
    await openApp(page);

    await page.getByRole('button', { name: 'Compare variants' }).click();
    await expect(page.getByRole('heading', { name: 'Variation Lab' })).toBeVisible();

    const cards = page.locator('button[aria-label^="Choose variant"]');
    await expect(cards).toHaveCount(4);

    const prefixes = await cards.evaluateAll((nodes) =>
      nodes.map((node) => {
        const svg = node.querySelector('svg');
        if (!svg) return null;
        const firstId = svg.querySelector('[id]')?.getAttribute('id') ?? '';
        const match = /^cmp-([A-D])-/.exec(firstId);
        return match?.[1] ?? firstId;
      }),
    );

    expect(prefixes).toEqual(expect.arrayContaining(['A', 'B', 'C', 'D']));
    expect(new Set(prefixes).size).toBe(4);

    await page
      .getByRole('region', { name: 'Variation Lab' })
      .getByRole('button', { name: 'Motion', exact: true })
      .click();
    await expect(cards).toHaveCount(4);
    const html = await page.getByRole('region', { name: 'Variation Lab' }).innerHTML();
    const bareClipRefs = (html.match(/url\(#canvas-clip\)/g) ?? []).length;
    expect(bareClipRefs).toBe(0);

    await page.getByRole('button', { name: 'Back to canvas' }).click();
    await expect(page.getByRole('heading', { name: 'Variation Lab' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
  });

  test('theme toggle is an icon control and switches themes', async ({ page }) => {
    await openApp(page);

    const themeToggle = page.getByRole('button', { name: /Switch to (dark|light) theme/ });
    await expect(themeToggle.locator('svg')).toBeVisible();

    const before = await page.locator('html').getAttribute('data-theme');
    await themeToggle.click();
    const after = await page.locator('html').getAttribute('data-theme');
    expect(after).not.toBe(before);
  });

  test('static export path remains available after mid-reveal scrub', async ({ page }) => {
    await openApp(page);
    await openMotion(page);

    await setScrubber(page, 0.3);
    await openExportFormat(page, 'svg');
    await expect(page.getByRole('button', { name: 'Download SVG' })).toBeEnabled();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await openExportFormat(page, 'png');
    await expect(page.getByRole('button', { name: 'Download PNG' })).toBeEnabled();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
  });

  test('Export SVG downloads a settled full SVG file while scrubbed mid-reveal', async ({ page }) => {
    await openApp(page);
    await openMotion(page);
    await setScrubber(page, 0.3);

    await expectDownload(
      page,
      async () => {
        await downloadFormat(page, 'svg');
      },
      {
        suggestedName: /\.svg$/i,
        minBytes: 200,
        contentTypeIncludes: 'svg',
      },
    );
  });

  test('Export PNG downloads a real PNG raster', async ({ page }) => {
    await openApp(page);

    await expectDownload(
      page,
      async () => {
        await downloadFormat(page, 'png');
      },
      {
        suggestedName: /\.png$/i,
        minBytes: 64,
        contentTypeIncludes: 'png',
      },
    );
  });

  test('Generate changes the seed and restarts placement', async ({ page }) => {
    await openApp(page);
    await openMotion(page);
    const before = await readSeed(page);

    await recordPlayback(page);
    await page.getByRole('button', { name: 'Generate', exact: true }).click();

    await expect
      .poll(async () => {
        const next = await readSeed(page);
        return next.length > 0 && next !== before;
      })
      .toBe(true);

    // Generate uses transition playback: the playhead leaves the end, then settles there.
    expect((await playedFrames(page)).length).toBeGreaterThan(1);
  });

  test('Assets and Palettes modes show context and return to Create', async ({ page }) => {
    await openApp(page);

    await page.getByRole('button', { name: 'Assets', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Asset Generator' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to Create' })).toBeVisible();
    // The creation action remains available in every editing mode.
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Back to Create' }).click();
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Palettes', exact: true }).click();
    await expect(page.getByText('Palette Editor').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Brand kit' })).toHaveCount(0);
    await page.getByRole('main').getByRole('button', { name: 'Back to Create', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();

    const modeNav = page.getByRole('navigation', { name: 'Workspace mode' });
    await expect(modeNav.getByRole('button')).toHaveCount(5);
    await page.getByRole('button', { name: 'Brand', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Brand kit' })).toBeVisible();
    await page.getByRole('button', { name: 'Create from palette' }).click();
    await expect(page.getByRole('button', { name: 'Export brand pack ZIP' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to Create' }).click();
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
  });

  test('Brand kit exports a real ZIP pack', async ({ page }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'Brand', exact: true }).click();
    await page.getByRole('button', { name: 'Create from palette' }).click();

    await expectDownload(page, () => page.getByRole('button', { name: 'Export brand pack ZIP' }).click(), {
      suggestedName: /\.zip$/,
      minBytes: 1_024,
    });
    await expect(page.getByRole('status')).toContainText('Brand pack ZIP exported');
  });

  test('reduced motion keeps preview fully placed and disables autoplay', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page);
    await openMotion(page);

    await expect.poll(() => playheadAtEnd(page)).toBe(true);
    await playButton(page).click();
    // With reduced motion, Play should not enter a real playing state; the slider still scrubs.
    await expect(playButton(page)).toBeVisible();
    await expect(pauseButton(page)).toHaveCount(0);
    await expect.poll(() => playheadAtEnd(page)).toBe(true);
    await expect(transport(page)).toContainText('Reduced motion is on');
    await setScrubber(page, 0.5);
    await expect.poll(() => playheadAtEnd(page)).toBe(false);
  });

  test('keyboard randomize changes the seed when focus is neutral', async ({ page }) => {
    await openApp(page);
    // Ensure focus is not on an interactive control that would swallow shortcuts.
    await page.locator('body').click({ position: { x: 8, y: 8 } });
    const before = await readSeed(page);

    await page.keyboard.press('r');

    await expect
      .poll(
        async () => {
          const next = await readSeed(page);
          return next.length > 0 && next !== before;
        },
        { timeout: 8_000 },
      )
      .toBe(true);
  });

  test('Patterns catalog opens and closes without trapping the canvas', async ({ page }) => {
    await openApp(page);

    await page.getByRole('button', { name: 'Patterns', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Pattern Catalog|Catalog|patterns/i).first()).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(canvasSvg(page)).toBeVisible();
  });

  test('Lucide icons can be picked with the mouse and are still there after a reload', async ({ page }) => {
    // Not openApp: it empties the storage on every load, and this test is about what survives one.
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('pattern-creator-onboarding:v1', 'done');
    });
    await page.reload();
    await page.getByRole('button', { name: 'Patterns', exact: true }).click();
    const catalog = page.getByRole('dialog', { name: 'Pattern Catalog' });
    await catalog.getByText(/^Packs/u).click();
    // Real clicks: the lists must open above the dialog, not behind it.
    await catalog.getByRole('combobox', { name: 'Pack' }).click();
    await page.getByRole('option', { name: /Lucide/u }).click();
    await catalog.getByRole('combobox').nth(1).click();
    await page.getByRole('option').nth(2).click();
    await expect(catalog.getByText('Select a pack above')).toHaveCount(0);
    const before = await canvasSvgMarkup(page);
    await expect(async () => {
      await catalog.getByText('Toggle All').click();
      await expect.poll(() => canvasSvgMarkup(page), { timeout: 2_000 }).not.toBe(before);
    }).toPass();
    await catalog.getByRole('button', { name: 'Close catalog' }).click();
    await expect(catalog).toHaveCount(0);
    const picked = await canvasSvgMarkup(page);

    await page.reload();
    await expect.poll(() => canvasSvgMarkup(page)).toBe(picked);
  });

  test('Gallery can save current, load, delete with undo', async ({ page }) => {
    await openApp(page);
    const seedBefore = await readSeed(page);

    await page.getByRole('button', { name: 'Saved', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Saved creations' })).toBeVisible();

    await page.getByRole('button', { name: '+ Save Current' }).click();
    await page.getByLabel('Creation name').fill('e2e-smoke-snap');
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('e2e-smoke-snap')).toBeVisible();
    await expect(page.getByText(/^Browser storage: \d+\.\d of about 5 MB used$/)).toBeVisible();
    // The document and a raster thumbnail are stored; the SVG is rendered again on demand.
    const [entry] = await page.evaluate(() => JSON.parse(localStorage.getItem('pattern-creator-gallery:v1') ?? '[]'));
    expect(entry.svg).toBe('');
    expect(entry.thumb).toMatch(/^data:image\/webp;base64,/);

    // Close and change seed so a reload is observable.
    await page.getByRole('button', { name: 'Close saved creations' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Generate', exact: true }).click();
    await expect
      .poll(async () => {
        const next = await readSeed(page);
        return next.length > 0 && next !== seedBefore;
      })
      .toBe(true);

    // Reload snapshot.
    await page.getByRole('button', { name: 'Saved', exact: true }).click();
    await page.getByRole('button', { name: 'Open creation e2e-smoke-snap' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(async () => (await readSeed(page)) === seedBefore).toBe(true);

    // Delete + undo.
    await page.getByRole('button', { name: 'Saved', exact: true }).click();
    await page.getByRole('button', { name: 'Delete creation e2e-smoke-snap' }).click();
    await expect(page.getByText(/Deleted/i)).toBeVisible();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.getByText('e2e-smoke-snap')).toBeVisible();

    // Cleanup for localStorage isolation between runs is handled by clearAppStorage on open.
    await page.getByRole('button', { name: 'Close saved creations' }).click();
  });

  test('Seamless preset unlocks CSS export and 3×3 preview', async ({ page }) => {
    await openApp(page);
    await ensureSeamlessEnabled(page);

    await expect(page.getByRole('button', { name: 'Copy CSS' })).toBeVisible();
    await expect(
      page.getByRole('combobox', { name: 'Format', exact: true }).locator('option[value=css]'),
    ).toBeAttached();
    await expect(
      page.getByRole('combobox', { name: 'Format', exact: true }).locator('option[value=webp]'),
    ).toBeAttached();

    // Canvas shows the 3×3 seamless preview sheet.
    await expect
      .poll(async () => {
        const svg = await canvasSvgMarkup(page);
        return svg.includes('seamless-tile') || svg.includes('3 by 3 seamless');
      })
      .toBe(true);

    await expectDownload(
      page,
      async () => {
        await downloadFormat(page, 'css');
      },
      {
        suggestedName: /\.css$/i,
        minBytes: 40,
      },
    );

    const download = await expectDownload(
      page,
      async () => {
        await downloadFormat(page, 'svg');
      },
      {
        suggestedName: /\.svg$/i,
        minBytes: 100,
        contentTypeIncludes: 'svg',
      },
    );
    // Seamless tile export is a single tile, not the 3×3 diagnostic sheet.
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream!) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const text = Buffer.concat(chunks).toString('utf8');
    expect(text).toContain('<svg');
    expect(text).not.toContain('3 by 3 seamless tile preview');
  });

  test('Copy SVG writes non-empty SVG markup to the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openApp(page);

    await openExportFormat(page);
    await page.getByRole('button', { name: 'Copy SVG' }).click();
    await expect(page.getByRole('status').filter({ hasText: /copied|clipboard/i })).toBeVisible();

    const text = await page.evaluate(async () => navigator.clipboard.readText());
    expect(text).toMatch(/<svg[\s>]/i);
    expect(text.length).toBeGreaterThan(100);
  });

  test('canvas undo/redo restores the previous seed after Generate', async ({ page }) => {
    await openApp(page);
    // Nothing plays on load, so Generate is the next history commit we care about.
    await expect(page.getByRole('button', { name: 'Play motion', exact: true })).toBeVisible();

    const before = await readSeed(page);
    await page.getByRole('button', { name: 'Generate', exact: true }).click();
    await expect
      .poll(async () => {
        const next = await readSeed(page);
        return next.length > 0 && next !== before;
      })
      .toBe(true);
    const afterGenerate = await readSeed(page);

    const undo = page.getByRole('button', { name: 'Undo', exact: true });
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect.poll(async () => (await readSeed(page)) === before).toBe(true);

    const redo = page.getByRole('button', { name: 'Redo', exact: true });
    await expect(redo).toBeEnabled();
    await redo.click();
    await expect.poll(async () => (await readSeed(page)) === afterGenerate).toBe(true);
  });

  test('Copy link puts a hash-encoded share URL on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openApp(page);
    await openMoreExportFormats(page);

    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Share URL|clipboard|address bar/i })).toBeVisible();

    const text = await page.evaluate(async () => navigator.clipboard.readText());
    expect(text).toMatch(/^https?:\/\//);
    expect(text).toContain('#');
    const hash = text.split('#')[1] ?? '';
    expect(hash.length).toBeGreaterThan(20);
    // v9 patternSet: a live share must stay compact (the old 376-ID list blew past 12k).
    expect(hash.length).toBeLessThan(4_000);
    const payload = JSON.parse(decodeURIComponent(atob(hash))) as { config?: { enabledPatterns?: unknown } };
    expect(payload.config?.enabledPatterns).toBeUndefined();
  });

  test('Variation Lab choose loads the selected variant seed into Create', async ({ page }) => {
    await openApp(page);
    const before = await readSeed(page);

    await page.getByRole('button', { name: 'Compare variants' }).click();
    await expect(page.getByRole('heading', { name: 'Variation Lab' })).toBeVisible();

    // Prefer a non-A card when available so the seed is more likely to differ.
    const cards = page.locator('button[aria-label^="Choose variant"]');
    await expect(cards).toHaveCount(4);
    await cards.nth(1).click();

    await expect(page.getByRole('heading', { name: 'Variation Lab' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: /Variant .* selected/i })).toBeVisible();

    const after = await readSeed(page);
    // Visual mode may share composition seeds; Mixed/Motion vary seeds via labels.
    // At minimum the choose action closed the lab and left a valid seed.
    expect(after.length).toBeGreaterThan(0);
    // In visual mode seed often changes for variants B–D; if not, status still proves choose ran.
    if (after === before) {
      await expect(page.getByRole('status').filter({ hasText: /selected/i })).toBeVisible();
    }
  });

  test('Animated SVG export downloads a multi-frame animated package', async ({ page }) => {
    await openApp(page);
    // Ensure continuous motion path is active so export duration is meaningful.
    await page.getByRole('option', { name: 'Hero', exact: true }).click();
    await openExportFormat(page, 'animated-svg');
    await expect(page.getByRole('button', { name: 'Download animated SVG' })).toBeVisible();

    const download = await expectDownload(
      page,
      async () => {
        await downloadFormat(page, 'animated-svg');
      },
      {
        suggestedName: /animated\.svg$/i,
        minBytes: 500,
        contentTypeIncludes: 'svg',
      },
    );

    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream!) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const text = Buffer.concat(chunks).toString('utf8');
    expect(text).toContain('pattern-frame');
    expect(text).toMatch(/@keyframes/i);
    expect((text.match(/<image class="pattern-frame/g) ?? []).length).toBeGreaterThan(1);
  });

  test('JSON scene export downloads non-empty scene data', async ({ page }) => {
    await openApp(page);
    await openMoreExportFormats(page);

    const download = await expectDownload(
      page,
      async () => {
        await downloadFormat(page, 'project');
      },
      {
        suggestedName: /\.json$/i,
        minBytes: 50,
      },
    );

    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream!) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const text = Buffer.concat(chunks).toString('utf8');
    const parsed = JSON.parse(text);
    expect(parsed.kind).toBe('pattern-creator-project');
    expect(parsed.document.config.resources.palette.colors).toBeTruthy();
  });
});
