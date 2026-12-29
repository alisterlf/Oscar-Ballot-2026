import { defineConfig, devices } from '@playwright/test';

/** The whole app, as it is published, against the local test database and a fake Google sign-in. */
export default defineConfig({
  testDir: 'tests/app',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  reporter: process.env['CI'] ? [['github'], ['list']] : 'list',
  timeout: 20_000,
  use: {
    ...devices['Pixel 7'],
    channel: 'chrome',
    baseURL: 'http://127.0.0.1:5000',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
  },
  projects: [
    // The 2026 Nominees and the date of the Ceremony, which the other tests need.
    { name: 'load', testMatch: /load\.setup/ },
    { name: 'app', testIgnore: /new-version|crowd|what-is-stored|winners|load\.setup/, dependencies: ['load'] },
    // Closes the picks of 2026, and makes someone else the Admin.
    { name: 'winners', testMatch: /winners/, dependencies: ['app'] },
    // Fills the queue of people waiting, so nobody else can join at the same time.
    { name: 'crowd', testMatch: /crowd/, dependencies: ['winners'] },
    // Changes the published files, so nothing else can run at the same time.
    { name: 'new-version', testMatch: /new-version/, dependencies: ['crowd'] },
    // Looks at everything the other tests saved.
    { name: 'what-is-stored', testMatch: /what-is-stored/, dependencies: ['winners'] },
  ],
});
