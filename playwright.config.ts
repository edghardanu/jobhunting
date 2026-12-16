import { defineConfig, devices } from "@playwright/test";

const port = 3100;

// Jalankan "npm run build" dulu. Server memakai data/e2e.db yang dibuat ulang tiap kali.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    // Memakai Chrome yang sudah terpasang, jadi tidak perlu mengunduh peramban lain.
    channel: process.env.CI ? undefined : "chrome",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "alur", testMatch: /alur\.spec/, use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 }, channel: process.env.CI ? undefined : "chrome" } },
    { name: "tampilan", testMatch: /tampilan\.spec|keamanan\.spec|admin\.spec/, dependencies: ["alur"], use: { viewport: { width: 1360, height: 900 } } },
  ],
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: `http://localhost:${port}/`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: { PORT: String(port) },
  },
});
