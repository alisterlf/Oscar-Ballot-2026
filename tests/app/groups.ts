import { expect, type Page } from '@playwright/test';
import { slowly } from './people';

/** Keeps what the app would hand to the phone's own share window. Call it before the page opens. */
export const keepWhatIsSent = (page: Page) =>
  page.addInitScript(() => {
    navigator.share = async ({ url } = {}) => void Object.assign(window, { sent: url });
  });

/** For an Approved User. Leaves the new Group open. */
export async function createGroup(page: Page, name: string): Promise<void> {
  await page.goto('/groups');
  await page.getByRole('button', { name: 'Criar grupo' }).click();
  const dialog = page.getByRole('dialog', { name: 'Novo grupo' });
  await dialog.getByLabel('Nome do grupo').fill(name);
  await dialog.getByRole('button', { name: 'Criar grupo' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible(slowly);
}

/** The link that the Group Owner sends from the open Group. */
export async function sendLink(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Mandar link' }).click();
  return page.evaluate(() => (window as { sent?: string }).sent!);
}

/** Someone's row in the open Group. */
export const personIn = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name });
