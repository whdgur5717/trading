import { defineConfig } from "@playwright/test"

export default defineConfig({
  testMatch: "**/home.e2e.ts",
  forbidOnly: true,
  use: {
    baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL,
    extraHTTPHeaders: process.env.RELEASE_PREVIEW
      ? { "X-Release-Preview": process.env.RELEASE_PREVIEW }
      : undefined,
    serviceWorkers: "block",
  },
  expect: { timeout: 15_000 },
})
