import { defineConfig, devices } from "@playwright/test";

const origin = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    baseURL: origin,
    ...(process.env.PLAYWRIGHT_USE_SYSTEM_CHROME === "1"
      ? { channel: "chrome" }
      : {}),
  },
  webServer: [
    {
      command: "pnpm --filter @marketpulse/server start",
      url: "http://127.0.0.1:3001/api/health",
    },
    {
      command:
        "pnpm --filter @marketpulse/web preview --host 127.0.0.1 --port 4173 --strictPort",
      url: origin,
    },
  ],
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" },
    },
  ],
});
