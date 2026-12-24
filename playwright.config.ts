import { defineConfig, devices } from "@playwright/test";
import { env } from "./src/config/env";

/**
 * Projects:
 * - mobile-ui: browser tests on a 360 px phone screen (most customers shop on mobile).
 * - api:       API tests with Playwright's request client, no browser.
 * - db-reset:  tests tagged @db-reset that need a fresh database. They run
 *              after the other two, one at a time (see src/support/lock.ts).
 */
const phone = { ...devices["Pixel 7"], viewport: { width: 360, height: 800 } };
const DB_RESET_TAG = /@db-reset/;

export default defineConfig({
  testDir: "tests",
  globalSetup: "./global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.WORKERS ? Number(process.env.WORKERS) : undefined,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
  ],
  use: {
    baseURL: env.baseUrl,
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile-ui",
      testDir: "tests/ui",
      grepInvert: DB_RESET_TAG,
      use: phone,
    },
    {
      name: "api",
      testDir: "tests/api",
      grepInvert: DB_RESET_TAG,
      use: { extraHTTPHeaders: { Accept: "application/json" } },
    },
    {
      name: "db-reset",
      grep: DB_RESET_TAG,
      fullyParallel: false,
      dependencies: ["mobile-ui", "api"],
      use: phone,
    },
  ],
});
