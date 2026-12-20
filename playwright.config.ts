import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  timeout: 120000,
  use: {
    baseURL: "http://127.0.0.1:5179",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: [
    {
      command: "npm run api",
      url: "http://127.0.0.1:8019/api/v1/health",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npm run web",
      url: "http://127.0.0.1:5179",
      reuseExistingServer: !process.env.CI,
    },
  ],
});
