import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests: the real game, built and served the way players get it, played in Chromium.
 * Run with: npm run e2e  (the first time on a new computer: npx playwright install chromium)
 * npm run e2e runs the "desktop" and "phone" projects in parallel, then the performance projects one at a time.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: true,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: "http://localhost:4173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // What the game does, on a laptop screen and on a phone. These run in parallel.
    { name: "desktop", testIgnore: /performance/, use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
    // The launcher and Database Administrator tests start programs on fixed ports, so they run in one project only.
    { name: "phone", testIgnore: [/performance/, /launcher/, /admin/], use: { ...devices["Pixel 7"] } },
    // How smoothly it runs. Measured on its own (npm run e2e runs these with one worker after the others),
    // because other browsers running at the same time would slow it down.
    // Tracing and screenshots are off here: recording them uses the same computer time that is being measured.
    {
      name: "performance-desktop",
      testMatch: /performance/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 }, trace: "off", screenshot: "off" },
    },
    { name: "performance-phone", testMatch: /performance/, use: { ...devices["Pixel 7"], trace: "off", screenshot: "off" } },
  ],
  webServer: {
    command: "npm run build:web && npx vite preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
