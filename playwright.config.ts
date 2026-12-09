import { defineConfig, devices } from "@playwright/test"

const localPlaywrightPort = 3106
const localPlaywrightBaseUrl = `http://127.0.0.1:${localPlaywrightPort}`
const isProtectedPreview = process.env.PLAYWRIGHT_VERCEL_TRUSTED_OIDC === "true"

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  ...(process.env.CI ? { workers: 2 } : {}),
  reporter: "html",
  use: {
    serviceWorkers: "block",
    ...(process.env.PLAYWRIGHT_PREVIEW_DEPLOYMENT_URL
      ? { extraHTTPHeaders: { "x-vercel-skip-toolbar": "1" } }
      : {}),
    baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL || localPlaywrightBaseUrl,
    trace: isProtectedPreview ? "off" : "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
    },
  ],
  ...(process.env.PLAYWRIGHT_TEST_BASE_URL
    ? {}
    : {
        webServer: {
          command: `pnpm --filter @mapachess/web... build && pnpm --filter @mapachess/web start --hostname 127.0.0.1 --port ${localPlaywrightPort}`,
          url: localPlaywrightBaseUrl,
          reuseExistingServer: false,
        },
      }),
})
