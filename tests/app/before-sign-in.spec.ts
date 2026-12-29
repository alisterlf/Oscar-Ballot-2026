import { expect, Page, test } from '@playwright/test';

const openSettings = (page: Page) => page.getByRole('button', { name: /^(Idioma, tema e conta|Language, theme and account)$/ }).click();

test('the first page says what the app does and links the privacy page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Awards Ballot' })).toBeVisible();
  await expect(page.getByText('Palpites para o Oscar', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Veja o que fazemos com seus dados' }).click();
  await expect(page).toHaveURL('/privacy');
  await expect(page.getByRole('heading', { name: 'Privacidade' })).toBeVisible();
});

test('the privacy page opens without signing in, in both languages', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Quem cuida do app', exact: true })).toBeVisible();
  await openSettings(page);
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Who runs the app', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Who runs the app', exact: true })).toBeVisible();
});

test('the theme follows the phone until the person chooses one', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const LIGHT = 'rgb(232, 234, 237)';
  const DARK = 'rgb(15, 17, 19)';

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/privacy');
  expect(await background()).toBe(DARK);
  await openSettings(page);
  await page.getByRole('menuitemradio', { name: 'Claro' }).click();
  expect(await background()).toBe(LIGHT);
  await page.reload();
  expect(await background()).toBe(LIGHT);
});

test('the app can be installed', async ({ page }) => {
  await page.goto('/privacy');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const chrome = await page.context().newCDPSession(page);
  const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors');
  // Playwright opens every test in a private window, where Chrome never installs anything.
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([]);
});

test('both languages work without a connection', async ({ page, context }) => {
  await page.goto('/privacy');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // From here on, the service worker answers.
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quem cuida do app', exact: true })).toBeVisible();
  await openSettings(page);
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Who runs the app', exact: true })).toBeVisible();
});
