import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { canvasSvg, downloadFormat, expectDownload, openExportFormat, readSeed } from './helpers.js';

async function boot(page: Page) {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('pattern-creator-onboarding:v1', 'done');
  });
  await page.reload();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible();
}
async function project(page: Page) {
  await openExportFormat(page, 'project');
  const file = await expectDownload(page, () => downloadFormat(page, 'project'));
  return JSON.parse(await readFile((await file.path())!, 'utf8'));
}
async function closeExport(page: Page) {
  await page
    .getByRole('dialog', { name: 'Export creation' })
    .getByRole('button', { name: 'Close', exact: true })
    .click();
}
async function importProject(page: Page, data: unknown) {
  await openExportFormat(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open project file…' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'creation.pattern.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
}

test('project restores embedded palette and motifs without installing libraries; invalid import is atomic', async ({
  page,
}) => {
  await boot(page);
  const data = await project(page);
  data.document.config.seed = 'portable-creation';
  data.document.config.paletteId = 'custom-portable';
  data.document.config.resources.palette.id = 'custom-portable';
  data.document.config.resources.palette.colors.foreground = '#13579b';
  data.document.config.resources.icons = [
    {
      id: 'custom-triangle',
      name: 'Portable triangle',
      createdAt: 1,
      viewBox: { width: 24, height: 24 },
      primitives: [{ type: 'path', d: 'M2 2 L22 2 L12 22 Z', fill: 'currentColor' }],
    },
  ];
  data.document.config.enabledPatterns = ['custom-triangle'];
  data.document.config.patternSet = { pack: 'custom', exclude: [], extra: ['custom-triangle'] };
  await importProject(page, data);
  await expect(page.getByRole('status')).toContainText('Project opened');
  const restored = await project(page);
  expect(restored.document.config.resources.palette.colors.foreground).toBe('#13579b');
  expect(restored.document.config.resources.icons[0].id).toBe('custom-triangle');
  expect(await page.evaluate(() => localStorage.getItem('pattern-creator-imported-icons:v1'))).toBeNull();
  await closeExport(page);
  await page.reload();
  expect(await readSeed(page)).toBe('portable-creation');
  await importProject(page, { ...data, version: 999 });
  await expect(page.getByRole('status')).toContainText('could not be opened');
  await closeExport(page);
  expect(await readSeed(page)).toBe('portable-creation');
  await expect(canvasSvg(page)).toBeVisible();
});

test('flat preview survives mode switches and leaves project and SVG exports intact', async ({ page }) => {
  await boot(page);
  const before = await project(page);
  await closeExport(page);
  await page.getByRole('button', { name: 'Flat preview' }).click();
  await page.getByRole('button', { name: 'Palettes', exact: true }).click();
  await page.getByRole('button', { name: 'Back to Create' }).click();
  await expect(page.getByRole('button', { name: 'Show full look' })).toBeVisible();
  expect((await project(page)).document).toEqual(before.document);
  await openExportFormat(page, 'svg');
  const file = await expectDownload(page, () => downloadFormat(page, 'svg'));
  expect(await readFile((await file.path())!, 'utf8')).toContain('data-background-material="paper"');
});

test('cell keyboard selection, rotation, undo and pin persist through generation and reload', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Edit cells' }).click();
  const first = page.getByRole('button', { name: /^Cell row/ }).first();
  await first.focus();
  await first.press('Enter');
  await expect(page.getByRole('button', { name: 'Rotate 90°' })).toBeVisible();
  const before = await project(page);
  await closeExport(page);
  await page.getByRole('button', { name: 'Rotate 90°' }).click();
  const rotated = await project(page);
  const cell = rotated.document.config.cellEdits[0].block;
  expect(cell.renderSeed).toBe(before.document.config.seed);
  await closeExport(page);
  await page.getByRole('button', { name: /^Undo/ }).click();
  expect((await project(page)).document.config.cellEdits ?? []).toEqual([]);
  await closeExport(page);
  await page.getByRole('button', { name: /^Redo/ }).click();
  await page.getByRole('button', { name: 'Pin cell', exact: true }).click();
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await page.reload();
  const pinned = (await project(page)).document.config.cellEdits[0];
  expect(pinned.pinned).toBe(true);
  expect(pinned.block.rotation).toBe(cell.rotation);
  expect(pinned.block.renderSeed).toBe(cell.renderSeed);
});

test('placement lock preserves rectangles and unlocked palette varies', async ({ page }) => {
  await boot(page);
  await page.getByText('Keep when generating', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Placement', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Palette', exact: true }).uncheck();
  const initial = await project(page);
  await closeExport(page);
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  const first = await project(page);
  await closeExport(page);
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  const second = await project(page);
  expect(first.document.config.paletteId).not.toBe(initial.document.config.paletteId);
  expect(second.document.config.lockedPlacements).toEqual(first.document.config.lockedPlacements);
  expect(second.document.config.canvas).toEqual(initial.document.config.canvas);
});

test('Compare offers four compositions, keeps the chosen one and explains the Placement lock', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Compare variants' }).click();
  await page.getByRole('button', { name: 'Composition', exact: true }).click();
  const cards = page.locator('button[aria-label^="Choose variant"]');
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(2)).toContainText('Bands');
  await cards.nth(2).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Variation Lab' })).toHaveCount(0);
  const chosen = (await project(page)).document.config;
  expect(chosen.composition).toBe('bands');
  await closeExport(page);
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await page.reload();
  const kept = (await project(page)).document.config;
  expect(kept.composition).toBe('bands');
  expect(kept.seed).not.toBe(chosen.seed);
  await closeExport(page);

  const composition = page.getByRole('group', { name: 'Composition' });
  await expect(composition.getByRole('button', { name: 'Bands' })).toHaveAttribute('aria-pressed', 'true');
  await composition.getByRole('button', { name: 'Even' }).click();
  expect((await project(page)).document.config.composition).toBeUndefined();
  await closeExport(page);

  await page.getByText('Keep when generating', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Composition', exact: true })).toBeChecked();
  await page.getByRole('checkbox', { name: 'Placement', exact: true }).check();
  await expect(page.getByRole('checkbox', { name: 'Composition', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Compare variants' }).click();
  await page.getByRole('button', { name: 'Composition', exact: true }).click();
  await expect(page.getByText(/^Placement is locked/)).toBeVisible();
});

test('variant favorite, name, search and selected export survive reload', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Compare variants' }).click();
  const history = page
    .locator('details')
    .filter({ has: page.getByRole('searchbox', { name: 'Search variant history' }) });
  await expect(history.getByRole('textbox', { name: /^Rename/ }).first()).toBeVisible();
  await history
    .getByRole('button', { name: /^Favorite / })
    .first()
    .click();
  const rename = history.getByRole('textbox', { name: /^Rename/ }).first();
  await rename.fill('My favorite creation');
  await rename.press('Enter');
  await page.reload();
  await page.getByRole('button', { name: 'Compare variants' }).click();
  await page.getByRole('checkbox', { name: 'Favorites only' }).check();
  await page.getByRole('searchbox', { name: 'Search variant history' }).fill('My favorite');
  await expect(page.getByRole('textbox', { name: 'Rename My favorite creation' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search variant history' }).fill('');
  await page.getByRole('checkbox', { name: 'Favorites only' }).uncheck();
  const names = page.getByRole('textbox', { name: /^Rename/ });
  const total = await names.count();
  expect(total).toBeGreaterThan(1);
  await page.getByRole('button', { name: `Clear unstarred (${total - 1})` }).click();
  await expect(names).toHaveCount(1);
  await expect(page.getByRole('textbox', { name: 'Rename My favorite creation' })).toBeVisible();
  await page.getByRole('status').getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(names).toHaveCount(total);
  await page.getByRole('checkbox', { name: 'Select My favorite creation for export' }).check();
  await expectDownload(page, () => page.getByRole('button', { name: 'Export selected (1)' }).click(), {
    contentTypeIncludes: 'png',
  });
});

test('raster scale matches downloaded PNG dimensions and WebP is available outside seamless', async ({ page }) => {
  await boot(page);
  await openExportFormat(page, 'png');
  const original = await expectDownload(page, () => downloadFormat(page, 'png'));
  const bytes = await readFile((await original.path())!);
  await page.getByLabel('Scale', { exact: true }).selectOption('2');
  const doubled = await expectDownload(page, () => downloadFormat(page, 'png'));
  const doubleBytes = await readFile((await doubled.path())!);
  expect(doubleBytes.readUInt32BE(16)).toBe(bytes.readUInt32BE(16) * 2);
  expect(doubleBytes.readUInt32BE(20)).toBe(bytes.readUInt32BE(20) * 2);
  const webp = await expectDownload(page, () => downloadFormat(page, 'webp'));
  expect((await readFile((await webp.path())!)).subarray(8, 12).toString()).toBe('WEBP');
});

test('context previews retain creation data and expose editable hero text', async ({ page }) => {
  await boot(page);
  const before = await project(page);
  await closeExport(page);
  for (const value of ['hero', 'social', 'repeat']) {
    await page.getByRole('combobox', { name: 'Preview context' }).selectOption(value);
    await expect(page.getByRole('region', { name: 'Creation in context' })).toBeVisible();
    if (value === 'hero') {
      await page.getByLabel('Preview headline').fill('Make something new');
      await expect(page.getByRole('heading', { name: 'Make something new' })).toBeVisible();
    }
  }
  expect((await project(page)).document).toEqual(before.document);
});

test('opening a shared preview preserves the local draft until Open in editor', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await boot(page);
  const sharedSeed = await readSeed(page);
  await openExportFormat(page);
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('status')).toContainText('Share URL copied');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await closeExport(page);
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  const draft = await page.evaluate(() => localStorage.getItem('pattern-creator-config:v8'));
  await page.goto(link);
  await expect(page.getByRole('button', { name: 'Open in editor' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('pattern-creator-config:v8'))).toBe(draft);
  await page.getByRole('button', { name: 'Open in editor' }).click();
  await page.reload();
  expect(await readSeed(page)).toBe(sharedSeed);
});

test('mobile palette accepts spaces and partial hex input and supports arrow selection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await page.getByRole('button', { name: 'Palettes', exact: true }).click();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  await name.fill('');
  await name.pressSequentially('A soft blue');
  await expect(name).toHaveValue('A soft blue');
  await name.press('Enter');
  const color = page.getByRole('textbox', { name: 'Foreground', exact: true });
  await color.fill('#12');
  await color.pressSequentially('3456');
  await color.press('Tab');
  await expect(color).toHaveValue('#123456');
  const list = page.getByRole('listbox', { name: 'Palettes', exact: true });
  await list.getByRole('option').first().focus();
  await list.getByRole('option').first().press('ArrowRight');
  await expect(list.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // The committed roadmap capture is evidence for that release; reruns write to test results.
  await page.screenshot({ path: test.info().outputPath('mobile-palette-production.png') });
});

test('optional project logo is explicit and corruption recovers the previous creation', async ({ page }) => {
  await boot(page);
  const data = await project(page);
  data.logo = {
    logo: {
      name: 'Triangle',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2 L22 2 L12 22Z" fill="black"/></svg>',
    },
    corner: 'br',
  };
  await importProject(page, data);
  await expect(page.getByRole('status')).toContainText('Project opened');
  expect(await project(page)).not.toHaveProperty('logo');
  await page.getByRole('checkbox', { name: 'Include the preview logo' }).check();
  expect((await project(page)).logo.corner).toBe('br');
  await closeExport(page);
  const previous = await readSeed(page);
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await page.evaluate(() => localStorage.setItem('pattern-creator-config:v8', '{corrupt'));
  await page.reload();
  expect(await readSeed(page)).toBe(previous);
  await expect(page.getByRole('status')).toContainText('recovered');
});

test('active mode remains legible on hover in both themes', async ({ page }) => {
  await boot(page);
  for (const theme of ['dark', 'light']) {
    await page.getByRole('button', { name: `Switch to ${theme} theme` }).click();
    const active = page
      .getByRole('navigation', { name: 'Workspace mode' })
      .getByRole('button', { name: 'Create', exact: true });
    await active.hover();
    const ratio = await active.evaluate((node) => {
      const style = getComputedStyle(node);
      const luminance = (color: string) => {
        const values = (color.match(/[\d.]+/g) ?? [])
          .slice(0, 3)
          .map(Number)
          .map((value) => {
            const c = value / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
        return values[0]! * 0.2126 + values[1]! * 0.7152 + values[2]! * 0.0722;
      };
      const fg = luminance(style.color),
        bg = luminance(style.backgroundColor);
      return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  }
});

test('mobile anchors keep the focused control below the measured sticky header', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await page.getByRole('button', { name: 'Motion: Jump to motion', exact: true }).click();
  const boxes = await page.evaluate(() => {
    const header = document.querySelector('[aria-label="Workspace mode"]')!.parentElement!;
    return {
      headerBottom: header.getBoundingClientRect().bottom,
      targetTop: document.querySelector('#create-step-motion')!.getBoundingClientRect().top,
      focusTop: document.activeElement!.getBoundingClientRect().top,
    };
  });
  expect(boxes.targetTop).toBeGreaterThanOrEqual(boxes.headerBottom);
  expect(boxes.focusTop).toBeGreaterThanOrEqual(boxes.headerBottom);
});

test('WebM exports a real recording and PDF opens a printable full SVG', async ({ page }) => {
  await boot(page);
  await openExportFormat(page, 'webm');
  const video = await expectDownload(page, () => downloadFormat(page, 'webm'), {
    suggestedName: /\.webm$/,
    minBytes: 1024,
  });
  const bytes = await readFile((await video.path())!);
  expect(bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))).toBe(true);
  await openExportFormat(page, 'pdf');
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const popup = await popupPromise;
  await expect(popup.locator('svg')).toBeVisible();
  await expect(popup).toHaveTitle(/^Pattern - /);
  await popup.close();
});
