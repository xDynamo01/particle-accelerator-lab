import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 120000,
  use: {
    baseURL: "http://127.0.0.1:5189",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: [
    {
      command:
        "uv run uvicorn api:app --app-dir services/simulation-api --port 8029",
      env: { ARK_DB: `test-results/e2e-${process.pid}.sqlite3` },
      url: "http://127.0.0.1:8029/api/v1/health",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npx vite apps/frontend --port 5189 --strictPort",
      env: { ARK_TEST: "1" },
      url: "http://127.0.0.1:5189",
      reuseExistingServer: !process.env.CI,
    },
  ],
});
