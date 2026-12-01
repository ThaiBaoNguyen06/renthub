import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

// E2E tests (roadmap Phase 7). They create and delete their own data in the DEV database.
// Run: npm run test:e2e        (builds, then starts `next start` on port 3100)
//  or: E2E_BASE_URL=http://localhost:3100 npx playwright test   (against a server you started)
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 20_000 },
  workers: 1, // the specs share one dev database and walk through one story
  retries: 0,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    locale: "vi-VN",
    // Tracing slows every browser start/stop a lot on Windows. For a failing test, rerun it with --trace on.
    trace: "off",
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run build && npm run start -- -p 3100",
        url: `${baseURL}/api/health`,
        reuseExistingServer: true,
        timeout: 600_000,
        env: { NEXTAUTH_URL: baseURL },
      },
});
