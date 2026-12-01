import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', timeout: 30000, workers: 1,
  use: { baseURL: 'http://127.0.0.1:3210', launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] }, serviceWorkers: 'block', screenshot: 'only-on-failure' },
  webServer: { command: 'node server.ts', url: 'http://127.0.0.1:3210/api/health', env: { NODE_ENV: 'production', PORT: '3210', RADAR_DATA_DIR: '/tmp/radar-browser-audit' }, reuseExistingServer: false },
  reporter: [['list'], ['json', { outputFile: 'test-results/browser-results.json' }]],
});
