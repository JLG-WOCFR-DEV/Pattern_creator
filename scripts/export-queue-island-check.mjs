// Headless check of the Effect UI export queue pilot against the production build.
// No server: Playwright fulfils every request from dist/. Run `npm run build` first.
// Usage: node scripts/export-queue-island-check.mjs
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const dist = resolve(import.meta.dirname, '../dist');
const origin = 'http://island.test';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail });
  if (process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`);
};

const browser = await chromium.launch({
  headless: true,
  channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
  args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'],
});
try {
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
  await context.route(`${origin}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    const file = join(dist, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    try {
      await route.fulfill({
        body: await readFile(file),
        contentType: types[extname(file)] ?? 'application/octet-stream',
      });
    } catch {
      await route.fulfill({ status: 404, body: 'not found' });
    }
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const downloads = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));

  // Flag off: the island chunk must not load.
  await page.goto(`${origin}/`);
  await page.getByRole('button', { name: 'Export', exact: true }).waitFor();
  const islandScriptsOff = await page.evaluate(
    () => performance.getEntriesByType('resource').filter((entry) => /\/mount-[^/]+\.js$/.test(entry.name)).length,
  );
  check('flag off: island chunk not requested', islandScriptsOff === 0, `requests=${islandScriptsOff}`);

  await page.goto(`${origin}/?exportQueue`);
  const queue = page.getByRole('region', { name: 'Export queue' });
  await queue.waitFor({ timeout: 15_000 });
  check(
    'island mounted inside React host',
    await page.locator('[data-testid="export-queue-host"] section').count(),
    '',
  );
  check('empty state', await queue.getByText('No exports queued').isVisible());

  // StyleX classes on Effect UI markup resolve to theme tokens.
  const style = await queue.evaluate((node) => {
    const computed = getComputedStyle(node);
    return { radius: computed.borderRadius, background: computed.backgroundColor, className: node.className };
  });
  check(
    'StyleX applied to island markup',
    style.radius === '12px' && style.className.length > 0,
    JSON.stringify(style),
  );

  // Slow the CPU so jobs stay running/queued long enough to cancel them deterministically.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 40 });
  // Queue three jobs back-to-back from one popover session.
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export creation' });
  const format = dialog.getByRole('combobox', { name: 'Format' });
  const scale = dialog.getByRole('combobox', { name: 'Scale' });
  const add = dialog.getByRole('button', { name: 'Add to queue' });
  await format.selectOption('png');
  await scale.selectOption('2');
  await add.click();
  await format.selectOption('webp');
  await scale.selectOption('1');
  await add.click();
  await format.selectOption('png');
  await add.click();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  const rows = queue.locator('li');
  const statuses = () => rows.evaluateAll((items) => items.map((item) => item.dataset.status));
  check('three jobs listed', (await rows.count()) === 3, `rows=${await rows.count()}`);
  const before = await statuses();
  check('one running, others queued', before[0] === 'Running' && before[2] === 'Queued', before.join(','));
  const progressbars = await queue.getByRole('progressbar').count();
  check('running row shows a ui-kit progressbar', progressbars === 1, `progressbars=${progressbars}`);

  // Cancel the running job: its fiber is interrupted and the next job starts.
  await queue.getByRole('button', { name: 'Cancel PNG @2× export' }).click();
  const focus = await page.evaluate(
    () => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName,
  );
  const afterCancel = await statuses();
  check(
    'cancel running → Cancelled, next job Running',
    afterCancel[0] === 'Cancelled' && afterCancel[1] === 'Running',
    `${afterCancel.join(',')}; focus after re-render: ${focus}`,
  );
  // Cancel the queued job: nothing to interrupt.
  await queue.getByRole('button', { name: 'Cancel PNG export' }).click();
  check('cancel queued → Cancelled', (await statuses())[2] === 'Cancelled', (await statuses()).join(','));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForFunction(
    () => document.querySelectorAll('[aria-label="Export queue"] li')[1]?.getAttribute('data-status') === 'Done',
    undefined,
    { timeout: 60_000 },
  );
  // Retry the queued-then-cancelled job.
  await queue.getByRole('button', { name: 'Retry PNG export' }).click();
  await page.waitForFunction(
    () => document.querySelectorAll('[aria-label="Export queue"] li')[2]?.getAttribute('data-status') === 'Done',
    undefined,
    { timeout: 30_000 },
  );
  await page.waitForTimeout(500);
  const final = await statuses();
  check('final statuses', final.join(',') === 'Cancelled,Done,Done', final.join(','));
  check(
    'downloads: cancelled job never downloads',
    downloads.length === 2 && !downloads.some((name) => name.includes('@2x')),
    downloads.join(', '),
  );

  await queue.getByRole('button', { name: 'Clear finished' }).click();
  check('clear finished empties the list', (await rows.count()) === 0);
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
} finally {
  await browser.close();
}

for (const { name, ok, detail } of results)
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
process.exit(results.every((result) => result.ok) ? 0 : 1);
