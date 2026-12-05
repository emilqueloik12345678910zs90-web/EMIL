import { defineConfig } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}/cronicas-tres-coronas/`,
    trace: 'off',
  },
  projects: [
    {
      name: 'movil-horizontal',
      use: {
        browserName: 'chromium',
        viewport: { width: 915, height: 412 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: 'npm run preview',
    port: PORT,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
