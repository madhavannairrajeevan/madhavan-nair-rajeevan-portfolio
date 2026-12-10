import { defineConfig } from '@playwright/test';

const port = process.env.E2E_PORT || '3230';
const apiPort = process.env.E2E_API_PORT || '3231';
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'node start-ssr.mjs',
    url: `${baseURL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      ...process.env,
      PORT: port,
      API_PORT: apiPort,
      APP_URL: baseURL,
      SITE_URL: baseURL,
    },
  },
});
