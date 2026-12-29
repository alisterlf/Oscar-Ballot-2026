import { type Firestore, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/scheduler';
import { lockOf } from '../../../src/app/ballot/lock.ts';
import { DEFAULTS } from '../defaults.ts';
import { databasePoints } from '../points/database-points.ts';
import { prepareLeaderboards } from '../points/points.ts';
import { check, type Edition, type Task } from './clock.ts';
import { databaseTotals } from './database-totals.ts';
import { prepareTotals } from './totals.ts';

/** It can read, save and erase documents. It cannot reach the sign-in records or the copies. */
const serviceAccount = 'game-server@alister-ballot.iam.gserviceaccount.com';

/** What the server does by itself. Add a line here, and keep its rules in a file of their own. */
const tasks = (database: Firestore): Record<string, Task> => ({
  totals: (edition, now) => prepareTotals(edition, now, databaseTotals(database)),
  leaderboards: (edition, now) => prepareLeaderboards(edition, now, databasePoints(database)),
});

/** One minute after each five, because the Lock is at 22:55 and not everything has arrived at that same second. */
export const everyFiveMinutes = onSchedule({ ...DEFAULTS, serviceAccount, schedule: '1-59/5 * * * *', timeoutSeconds: 240 }, async () => {
  const database = getFirestore();
  const done = await check(await editions(database), tasks(database), new Date());
  if (done.length) logger.info(done.join('\n'));
});

async function editions(database: Firestore): Promise<Edition[]> {
  const { docs } = await database.collection('editions').get();
  return docs.flatMap((edition) => {
    const ceremonyAt = edition.get('ceremonyAt');
    return ceremonyAt instanceof Timestamp ? [{ id: edition.id, lock: lockOf(ceremonyAt.toDate()) }] : [];
  });
}
