import { defineConfig } from '@playwright/test';

// Passkeys do not work on IP addresses, so the tests must open the app by name.
const WEB_APP_URL = 'http://localhost:5173';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: { baseURL: WEB_APP_URL },
  webServer: [
    {
      command: 'npm --prefix ../backend run dev',
      url: 'http://127.0.0.1:3003/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        DATABASE_URL: 'postgresql://nextway:test@127.0.0.1:5435/nextway',
        JWT_ACCESS_SECRET: 'test-only-jwt-signing-secret-do-not-use-outside-tests',
      },
    },
    {
      command: 'npm run dev -- --strictPort',
      url: WEB_APP_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
