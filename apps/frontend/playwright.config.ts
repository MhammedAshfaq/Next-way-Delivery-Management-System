import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:5173' },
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
    { command: 'npm run dev -- --host 127.0.0.1 --strictPort', url: 'http://127.0.0.1:5173', reuseExistingServer: !process.env.CI, timeout: 120_000 },
  ],
});
