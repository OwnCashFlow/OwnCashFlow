import { defineConfig, devices } from "@playwright/test";

// scripts/e2e starts the app and sets the address.
export default defineConfig({
  testDir: "tests",
  forbidOnly: true,
  // A test that passes only sometimes should be fixed, not repeated.
  retries: 0,
  timeout: 60_000,
  // The first requests after a start are slow, especially on a busy CI machine.
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    ...devices["Pixel 7"],
    baseURL: process.env.E2E_BASE_URL,
    actionTimeout: 10_000,
    trace: "retain-on-failure",
  },
});
