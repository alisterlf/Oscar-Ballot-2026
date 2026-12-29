import { FieldValue, Timestamp } from '@google-cloud/firestore';
import { openDatabase } from './database.ts';

// To enter Winners in an Edition before its Ceremony, and leave no trace of them. Nobody can change a Ballot in between.
//
// npm run try-winners -- <project> 2026 start    closes the picks now, and keeps the time of the Ceremony aside
// npm run try-winners -- <project> 2026 finish   erases the Winners and the Leaderboards, and puts the time back
const [project, edition, step] = process.argv.slice(2);
if (!project || !edition || (step !== 'start' && step !== 'finish'))
  throw new Error('Say which project, which Edition, and "start" or "finish": npm run try-winners -- alister-ballot 2026 start');
const database = openDatabase(project);
const document = database.doc(`editions/${edition}`);
const found = (await document.get()).data();
if (!found) throw new Error(`There is no Edition ${edition} in ${project}`);

/** Only while someone is trying. It is what tells made-up Winners from the ones of a real night. */
const isTrying = 'ceremonyBefore' in found;

if (step === 'start') {
  if (isTrying) throw new Error('It has already started. Finish it first');
  if (found['announcements']?.length) throw new Error(`${edition} already has Winners, and finishing would erase them`);
  await document.update({ ceremonyBefore: found['ceremonyAt'] ?? null, ceremonyAt: Timestamp.now() });
  console.log(`The picks of ${edition} are closed. When you are done: npm run try-winners -- ${project} ${edition} finish`);
} else {
  if (!isTrying) throw new Error('Nobody is trying Winners here, so nothing was erased');
  await document.update({ announcements: FieldValue.delete() });
  for (const part of ['leaderboards', 'places', 'counts']) await database.recursiveDelete(document.collection(part));
  const before: Timestamp | null = found['ceremonyBefore'];
  // Last, so that it can be repeated if something fails.
  await document.update({ ceremonyAt: before ?? FieldValue.delete(), ceremonyBefore: FieldValue.delete() });
  console.log(`${edition} has no Winners or Leaderboards. Its Ceremony ${before ? `is on ${before.toDate().toISOString()}` : 'has no date'} again.`);
}
await database.terminate();
