import { defineConfig, devices } from '@playwright/test';

/**
 * A config that runs here, on this machine.
 *
 * `playwright.config.ts` imports `lovable-agent-playwright-config`, which is
 * not installed and is a 0.0.0 placeholder on npm, so `npx playwright test`
 * cannot start at all, it fails the same way on the pre-existing
 * leaderboard spec. That file is left exactly as it is, in case the Lovable
 * runner supplies the package; this one sits beside it:
 *
 *   npx playwright test --config playwright.local.config.ts
 *
 * It serves the built site, so run `npx vite build` first (or let the
 * webServer command below do it).
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'line',
  use: {
    baseURL: 'http://localhost:4173',
    acceptDownloads: true,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  // Playwright 1.57 wants chrome-headless-shell revision 1200, which will not
  // download in this sandbox. Two newer shells are already installed, so point
  // at one. Override with PW_SHELL if the revision changes.
  projects: [
    {
      name: 'chromium',
      use: {
        launchOptions: {
          executablePath:
            process.env.PW_SHELL ??
            `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
        },
      },
    },
  ],
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
