import { defineConfig, devices } from '@playwright/test';

const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL;
const baseURL = externalBaseURL ?? 'http://127.0.0.1:3004';
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'chrome';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list']],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  // A disposable Linux CI runner owns its test fixture. Local servers always belong to Portly.
  webServer:
    !externalBaseURL && process.env.CI && process.platform === 'linux'
      ? {
          command: 'npm run preview -- --host 127.0.0.1 --port 3004 --strictPort',
          url: baseURL,
          reuseExistingServer: false,
          timeout: 60_000,
        }
      : undefined,
  // Exercise the production bundle. An explicit base URL delegates server ownership to Portly.
  // Development and preview servers are owned by Portly; pass PLAYWRIGHT_BASE_URL.
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'desktop',
      testMatch: /(smoke|roadmap|pixel-studio|resilience)\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        // Prefer system Chrome when Playwright's bundled chromium build is not installed yet.
        ...(channel ? { channel } : {}),
      },
    },
    {
      name: 'desktop-1920',
      testMatch: /responsive-1920\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1920, height: 1080 },
        ...(channel ? { channel } : {}),
      },
    },
    {
      name: 'tablet-768',
      testMatch: /tablet\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 768, height: 1024 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        ...(channel ? { channel } : {}),
      },
    },
    {
      name: 'mobile-390',
      testMatch: /mobile\.spec\.ts/,
      use: {
        // Chrome + phone viewport (not WebKit — channel chrome is Chromium-only).
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 3,
        ...(channel ? { channel } : {}),
      },
    },
    // The creation journey on every engine, Chrome included as the reference.
    // WebKit and Firefox come from `npx playwright install webkit firefox`.
    ...(['chromium', 'webkit', 'firefox'] as const).map((browserName) => ({
      name: `engine-${browserName}`,
      testMatch: /browsers\.spec\.ts/,
      // Firefox and WebKit render in software here: a busy machine slows their first page a lot.
      timeout: 90_000,
      use: {
        browserName,
        viewport: { width: 1280, height: 800 },
        ...(browserName === 'chromium' && channel ? { channel } : {}),
      },
    })),
    {
      // R5.2 pixel gate — 3–5 stable canvas crops. Not part of smoke:e2e.
      name: 'screenshots',
      testMatch: /screenshots\.spec\.ts/,
      snapshotPathTemplate: 'e2e/__screenshots__/{arg}{ext}',
      expect: {
        toHaveScreenshot: { maxDiffPixels: 480, animations: 'disabled' },
      },
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        ...(channel ? { channel } : {}),
      },
    },
    {
      // H.1 visual matrix — writes output/playwright/v1.2/*.png (manual QA, not pixel-diff).
      name: 'visual-matrix',
      testMatch: /visual-matrix\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        ...(channel ? { channel } : {}),
      },
    },
  ],
});
