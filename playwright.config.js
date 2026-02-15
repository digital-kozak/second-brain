module.exports = {
  testDir: './e2e',
  testMatch: '*.spec.js',
  use: {
    baseURL: 'http://localhost:3000',
    headless: true,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  reporter: [['list'], ['json', { outputFile: './e2e/test-results.json' }]],
  timeout: 60000,
  workers: 1,
};
