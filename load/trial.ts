import { Timestamp } from '@google-cloud/firestore';
import { openDatabase, saveNominees } from './database.ts';
import { readEditionFiles, toNomineeList } from './edition-file.ts';

// A made-up Edition, to try on the live app what only happens after the Lock. Only a tab opened at /?edition=trial shows it.
//
// npm run trial -- <project> 20       picks close in 20 minutes. Ballots that are already there stay
// npm run trial -- <project> erase    erases it, with everything that people did in it
const TRIAL = 'trial';
const LOCK_BEFORE_CEREMONY = 5;

const [project, what] = process.argv.slice(2);
const minutes = Number(what);
if (!project || (what !== 'erase' && (!what || !Number.isFinite(minutes))))
  throw new Error('Say which project, and in how many minutes picks close or "erase": npm run trial -- alister-ballot 20');
const database = openDatabase(project);

if (what === 'erase') {
  // Whatever later parts of the app save about an Edition is under its name, in a collection of their own.
  for (const collection of await database.listCollections()) await database.recursiveDelete(collection.doc(TRIAL));
  console.log('The trial Edition is gone.');
} else {
  const [edition, file] = [...readEditionFiles()].at(-1)!;
  await saveNominees(database, TRIAL, toNomineeList(file));
  const images = (await database.doc(`images/${edition}`).get()).data();
  if (images) await database.doc(`images/${TRIAL}`).set(images);
  const lock = new Date(Date.now() + minutes * 60_000);
  await database.doc(`editions/${TRIAL}`).set({ ceremonyAt: Timestamp.fromMillis(+lock + LOCK_BEFORE_CEREMONY * 60_000) }, { merge: true });
  console.log(`The trial Edition has the Nominees of ${edition}, and picks close at ${lock.toLocaleTimeString()}. Open it at /?edition=${TRIAL}`);
}
