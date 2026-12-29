import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { enterCeremony } from './people';

test('the 2026 list is loaded once, and loading it again changes nothing', async ({ page }) => {
  const load = () => execFileSync(process.execPath, ['load/load-nominees.ts', 'demo-awards-ballot'], { encoding: 'utf8', timeout: 15_000 });
  expect(load()).toContain('2026: saved');
  expect(load()).toContain('2026: already there, nothing changed');
  await enterCeremony(page, '2026', '2040-01-16T23:00:00Z');
});
