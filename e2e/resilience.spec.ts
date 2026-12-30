import { expect, test, type Page } from '@playwright/test';
import { canvasSvg, openApp, readSeed } from './helpers.js';

const DRAFT_KEY = 'pattern-creator-config:v8';
const RECOVERY_KEY = 'pattern-creator-config:recovery';

async function stored(page: Page, key = DRAFT_KEY): Promise<string | null> {
  return page.evaluate((storageKey) => localStorage.getItem(storageKey), key);
}

async function storedSeed(page: Page, key = DRAFT_KEY): Promise<string> {
  return JSON.parse((await stored(page, key)) ?? '{}').config?.seed;
}

test.describe('error barriers', () => {
  test('a Saved creations panel that fails to load keeps the canvas and the draft', async ({ page }) => {
    await openApp(page);
    const draft = await stored(page);
    const chunk = /\/assets\/Gallery-[\w-]+\.js|\/src\/app\/Gallery\.tsx/;
    await page.route(chunk, (route) => route.abort());
    await page.getByRole('button', { name: 'Saved', exact: true }).click();
    const failure = page.getByRole('alert', { name: 'Saved creations failed' });
    await expect(failure).toBeVisible();
    await expect(canvasSvg(page)).toBeVisible();
    expect(await stored(page)).toBe(draft);
    // Retry really reloads the chunk once the network is back.
    await page.unroute(chunk);
    await failure.getByRole('button', { name: 'Try again' }).click();
    await expect(failure).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /Saved/ }).first()).toBeVisible();
    expect(await stored(page)).toBe(draft);
  });

  test('an Asset Generator that fails to load offers a way back to the canvas', async ({ page }) => {
    await openApp(page);
    const draft = await stored(page);
    await page.route(/\/assets\/AssetGenerator-[\w-]+\.js|\/src\/app\/AssetGenerator\.tsx/, (route) => route.abort());
    await page.getByRole('button', { name: 'Assets', exact: true }).click();
    const failure = page.getByRole('alert', { name: 'Asset Generator failed' });
    await expect(failure).toBeVisible();
    await failure.getByRole('button', { name: 'Back to Create' }).click();
    await expect(canvasSvg(page)).toBeVisible();
    expect(await stored(page)).toBe(draft);
  });

  for (const { surface, chunk, open, ready } of [
    {
      surface: 'Compare',
      chunk: /\/assets\/VariantComparator-[\w-]+\.js|\/src\/app\/VariantComparator\.tsx/,
      open: (page: Page) => page.getByRole('button', { name: 'Compare variants' }).click(),
      ready: (page: Page) => page.getByRole('heading', { name: 'Variation Lab' }),
    },
    {
      surface: 'Motion settings',
      chunk: /\/assets\/MotionInspector-[\w-]+\.js|\/src\/app\/motion\/MotionInspector\.tsx/,
      open: (page: Page) => page.getByRole('button', { name: 'Edit motion', exact: true }).click(),
      ready: (page: Page) => page.getByRole('radiogroup', { name: 'Entrance' }),
    },
    {
      surface: 'Advanced controls',
      chunk: /\/assets\/AdvancedPanels-[\w-]+\.js|\/src\/app\/workspace-sidebar\/AdvancedPanels\.tsx/,
      open: (page: Page) => page.getByText('Advanced controls', { exact: true }).click(),
      ready: (page: Page) => page.getByRole('button', { name: /Color Set/ }),
    },
  ])
    test(`${surface}, loaded after the first render, can be retried when its download fails`, async ({ page }) => {
      await page.route(chunk, (route) => route.abort());
      await openApp(page);
      const draft = await stored(page);
      await open(page);
      const failure = page.getByRole('alert', { name: `${surface} failed` });
      await expect(failure).toBeVisible();
      expect(await stored(page)).toBe(draft);
      await page.unroute(chunk);
      await failure.getByRole('button', { name: 'Try again' }).click();
      await expect(failure).toHaveCount(0);
      await expect(ready(page)).toBeVisible();
    });

  test('the interface does not wait for the icon library', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/assets\/phosphor-pack-[\w-]+\.js|\/src\/assets\/phosphor-icons\.ts/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/');
    const blocks = page.locator('.info-overlay').getByText(/^\d+ blocks$/);
    await expect(blocks).toHaveText('0 blocks');
    await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeEnabled();
    release();
    await expect(blocks).toHaveText(/^[1-9]\d* blocks$/);
  });

  test('a crash anywhere shows the recovery screen without touching the draft', async ({ page }) => {
    // Not openApp: its init script clears storage on every load, and this test reloads.
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('pattern-creator-onboarding:v1', 'done');
    });
    await page.reload();
    await expect(canvasSvg(page)).toBeVisible();
    // Two saved versions: the draft and its recovery copy.
    await page.getByRole('button', { name: 'Generate', exact: true }).click();
    await expect.poll(() => storedSeed(page)).not.toBe('pattern-001');
    const draft = await stored(page);
    const recoverySeed = await storedSeed(page, RECOVERY_KEY);
    // Injected failure: the canvas bar reads matchMedia while rendering.
    await page.evaluate(() => {
      window.matchMedia = () => {
        throw new Error('Injected failure');
      };
    });
    // Any re-render now fails (an animation frame may get there first); the theme toggle forces one.
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('button[aria-label^="Switch to"]')?.click());
    const screen = page.getByRole('alert').filter({ hasText: 'Pattern Creator stopped working' });
    await expect(screen).toBeVisible();
    expect(await stored(page)).toBe(draft);
    const download = page.waitForEvent('download');
    await screen.getByRole('button', { name: 'Download project' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.pattern\.json$/u);
    const project = JSON.parse(
      await (await file.createReadStream()).toArray().then((chunks) => Buffer.concat(chunks).toString('utf8')),
    );
    expect(project.document.config.seed).toBe(JSON.parse(draft!).config.seed);
    // Restoring swaps the recovery copy in and reloads the app.
    await screen.getByRole('button', { name: 'Restore recovery copy' }).click();
    await expect(canvasSvg(page)).toBeVisible();
    expect(await readSeed(page)).toBe(recoverySeed);
    expect(await storedSeed(page, RECOVERY_KEY)).toBe(JSON.parse(draft!).config.seed);
  });
});

test('two tabs editing the same draft warn and lose nothing', async ({ context }) => {
  const first = await context.newPage();
  await openApp(first);
  const second = await context.newPage();
  await second.goto('/');
  await expect(canvasSvg(second)).toBeVisible();

  await first.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect.poll(() => readSeed(first)).not.toBe('pattern-001');
  const firstSeed = await readSeed(first);

  // The second tab is told, and its own edits are held instead of overwriting the first tab's draft.
  const warning = second.getByRole('alert', { name: 'Changed in another tab' });
  await expect(warning).toBeVisible();
  await second.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect.poll(() => readSeed(second)).not.toBe('pattern-001');
  const secondSeed = await readSeed(second);
  expect(secondSeed).not.toBe(firstSeed);
  expect(await storedSeed(second)).toBe(firstSeed);

  // Keeping the second tab's version saves it; the first tab's draft becomes the recovery copy.
  await warning.getByRole('button', { name: 'Keep this version' }).click();
  await expect(warning).toHaveCount(0);
  expect(await storedSeed(second)).toBe(secondSeed);
  expect(await storedSeed(second, RECOVERY_KEY)).toBe(firstSeed);

  // The first tab is warned in turn, loads the other version, and can still undo back to its own.
  const firstWarning = first.getByRole('alert', { name: 'Changed in another tab' });
  await expect(firstWarning).toBeVisible();
  await firstWarning.getByRole('button', { name: "Load the other tab's version" }).click();
  await expect.poll(() => readSeed(first)).toBe(secondSeed);
  await first.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect.poll(() => readSeed(first)).toBe(firstSeed);
});
