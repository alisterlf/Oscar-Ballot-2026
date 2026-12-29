import { expect, test } from '@playwright/test';
import { hasSignInRecord, newPerson, saveWaiting, signInWithGoogle, slowly } from './people';

test('when 50 people are already waiting, the next one is asked to try later', async ({ page }) => {
  await saveWaiting(page, 50);
  const ana = newPerson('Ana');
  await page.goto('/');
  await signInWithGoogle(page, ana);
  await page.getByRole('button', { name: 'Aceitar e participar' }).click();
  await expect(page.getByText('Já tem muita gente esperando aprovação.')).toBeVisible(slowly);
  await expect(page.getByText('Oi, Ana')).toBeHidden();
  expect(await hasSignInRecord(page, ana)).toBe(true);
});
