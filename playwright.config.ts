import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

// Gherkin features are compiled into Playwright specs under .features-gen/.
const testDir = defineBddConfig({
  features: 'features/*.feature',
  steps: 'src/steps/*.ts',
});

export default defineConfig({
  testDir,
  fullyParallel: false,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    // The app under test, started from the ClaudeProject repo (npm run dev).
    baseURL: process.env.BASE_URL || 'http://localhost:5050',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // PW_CHANNEL=msedge runs on the installed Microsoft Edge instead of
      // Playwright's downloaded Chromium (useful when the download is blocked).
      use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || undefined },
    },
  ],
});
