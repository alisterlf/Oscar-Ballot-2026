// PROTOTYPE. Copies site/ to dist/ with the page's own address in the link previews, which need full addresses.
// Run from this folder: node build.mjs https://the-temporary-address
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const origin = process.argv[2]?.replace(/\/$/, '');
if (!origin) throw new Error('Pass the address the page will have.');
rmSync('dist', { recursive: true, force: true });
cpSync('site', 'dist', { recursive: true });
for (const lang of ['pt', 'en']) {
  const file = `dist/l/${lang}.html`;
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll('__ORIGIN__', origin));
}
