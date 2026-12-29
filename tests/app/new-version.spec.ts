import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const PAGE = 'dist/awards-ballot/browser/index.html';
const VERSION = 'dist/awards-ballot/browser/ngsw.json';

test('a new version waits for the person to accept it', async ({ page }) => {
  const [oldPage, oldVersion] = [readFileSync(PAGE, 'utf8'), readFileSync(VERSION, 'utf8')];
  try {
    await page.goto('/privacy');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');

    const newPage = oldPage.replace('<title>Awards Ballot</title>', '<title>Awards Ballot, new</title>');
    const version = JSON.parse(oldVersion);
    version.timestamp += 1;
    version.hashTable['/index.html'] = createHash('sha1').update(newPage).digest('hex');
    writeFileSync(PAGE, newPage);
    writeFileSync(VERSION, JSON.stringify(version));

    // What the browser says when the person comes back to an app that was left open.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByText('Nova versão pronta')).toBeVisible();
    await expect(page).toHaveTitle('Awards Ballot');
    await page.getByRole('button', { name: 'Atualizar' }).click();
    await expect(page).toHaveTitle('Awards Ballot, new');
  } finally {
    writeFileSync(PAGE, oldPage);
    writeFileSync(VERSION, oldVersion);
  }
});
