import { defineConfig, devices } from "@playwright/test";
import { API_URL, E2E_BASE_URL, PRIMARY_USER_STATE, assertSafeTarget } from "./src/config/env";

assertSafeTarget();

const isCI = !!process.env.CI;

/**
 * Project layout
 * - setup            : registers a primary user via the API and saves its storageState
 * - api              : pure HTTP contract tests (no browser)
 * - chromium-desktop : UI flows on Desktop Chrome (CI)
 * - mobile-chrome    : the same UI flows on a Pixel 5 viewport (CI)
 * - firefox-desktop  : local cross-browser run (not executed in CI)
 */
export default defineConfig({
  testDir: "./specs",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
    ["junit", { outputFile: "test-results/junit.xml" }],
  ],
  use: {
    baseURL: E2E_BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 10_000,
  },
  projects: [
    {
      name: "setup",
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: "api",
      testMatch: /api\/.*\.spec\.ts/,
      use: { baseURL: API_URL },
    },
    {
      name: "chromium-desktop",
      testMatch: /ui\/.*\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], storageState: PRIMARY_USER_STATE },
    },
    {
      name: "mobile-chrome",
      testMatch: /ui\/.*\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Pixel 5"], storageState: PRIMARY_USER_STATE },
    },
    {
      name: "firefox-desktop",
      testMatch: /ui\/.*\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Firefox"], storageState: PRIMARY_USER_STATE },
    },
  ],
});
