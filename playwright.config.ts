import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.SMOKE_PORT ?? 3000);
const baseURL = `http://127.0.0.1:${port}`;

/** Public placeholders so the production build can boot in guest mode. */
const smokeFirebaseEnv = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "smoke-test",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "smoke-test.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "smoke-test",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "smoke-test.appspot.com",
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "0",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:0:web:smoke-test",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    locale: "en-US",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npx next start --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      ...smokeFirebaseEnv,
    },
  },
});
