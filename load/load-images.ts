import { openDatabase, saveImages } from './database.ts';
import { readEditionFiles, toNomineeList } from './edition-file.ts';
import { findImages, fiveMonthsAfter, tmdb } from './images.ts';

// npm run load:images -- <project>
// The output is public, so it only names our own Films and people, and never what TMDB has.
const [project] = process.argv.slice(2);
if (!project) throw new Error('Which project? For example: npm run load:images -- alister-ballot-test');

const key = process.env['TMDB_TOKEN']?.trim();
if (!key) console.log('No TMDB key, so nothing is asked. Addresses saved before stay until they expire.');
else {
  const database = openDatabase(project);
  for (const [edition, file] of readEditionFiles()) {
    const { missing, ...images } = await findImages(toNomineeList(file), tmdb(key));
    const expiresAt = fiveMonthsAfter(new Date());
    await saveImages(database, edition, images, expiresAt);
    console.log(`${edition}: ${Object.keys(images.films).length} posters and ${Object.keys(images.nominees).length} photos, until ${expiresAt.toISOString().slice(0, 10)}`);
    for (const each of missing) console.log(`- ${each}`);
  }
}
