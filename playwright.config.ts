import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3004';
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
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'desktop',
      testMatch: /smoke\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        // Prefer system Chrome when Playwright's bundled chromium build is not installed yet.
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
