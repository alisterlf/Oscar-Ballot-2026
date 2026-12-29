import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { newPerson, signInWithGoogle } from './people';

test('the 2026 list, once loaded, can be compared with the announcement', async ({ page }) => {
  const load = () => execFileSync(process.execPath, ['load/load-nominees.ts', 'demo-awards-ballot'], { encoding: 'utf8', timeout: 15_000 });
  expect(load()).toContain('2026: saved');
  expect(load()).toContain('2026: already there, nothing changed');

  await page.goto('/nominees/2026');
  await signInWithGoogle(page, newPerson('Ana'));

  await expect(page.getByRole('heading', { name: 'Indicados de 2026' })).toBeVisible();
  await expect(page.getByText('24 categorias, 125 indicados, 50 filmes')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(24);
  await expect(page.getByRole('listitem')).toHaveCount(125);
  const song = page.getByRole('listitem').filter({ hasText: 'Golden' });
  await expect(song).toContainText('Guerreiras do K-Pop · KPop Demon Hunters');
  await expect(song.getByRole('link', { name: 'EJAE' })).toHaveAttribute('href', 'https://www.imdb.com/name/nm12363614/');
});

test('an Edition without a list says so', async ({ page }) => {
  await page.goto('/nominees/2031');
  await signInWithGoogle(page, newPerson('Bia'));
  await expect(page.getByText('A lista desta edição ainda não foi carregada.')).toBeVisible();
});
