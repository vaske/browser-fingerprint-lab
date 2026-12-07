import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  use: { baseURL: "http://127.0.0.1:5189", trace: "retain-on-failure" },
  webServer: {
    command: "pnpm dev --port 5189",
    url: "http://127.0.0.1:5189",
    reuseExistingServer: false,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
