import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3333",
    trace: "retain-on-failure",
  },
  webServer: {
    // Not `npm run dev`: that one replaces NODE_OPTIONS.
    command: "npx --no-install next dev",
    url: "http://localhost:3333/en",
    env: {
      PORT: "3333",
      NODE_OPTIONS: "--experimental-sqlite --require ./tests/e2e/only-this-machine.cjs",
      // Where the links in the messages, and the way back from Stripe, lead to.
      NEXT_PUBLIC_SITE_URL: "http://localhost:3333",
      STRIPE_SECRET_KEY: "sk_test_e2e",
      STRIPE_WEBHOOK_SECRET: "whsec_e2e",
      INTAKE_PASSWORD: "test-pass",
      INTAKE_SESSION_SECRET: "test-secret-32-chars-minimum-1234",
      SQLITE_FILE: "data/diva.e2e.sqlite",
      // Everything else the app writes, so a run leaves the shop's files alone.
      ORDER_STORAGE_FILE: "data/e2e-orders.json",
      PRINT_QUEUE_FILE: "data/e2e-print-queue.json",
      DELIVERY_PHOTOS_DIR: "data/e2e-delivery-photos",
      EVENT_FILES_DIR: "data/e2e-event-files",
      TWILIO_DRY_RUN: "true",
    },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
});
