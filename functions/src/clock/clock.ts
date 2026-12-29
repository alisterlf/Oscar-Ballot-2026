/** An Edition whose Ceremony has a time. */
export interface Edition {
  id: string;
  lock: Date;
}

/** After the Lock. A pick made in the last second, or a clock that is a little ahead of the database's, is not left out. */
export const TIME_TO_ARRIVE = 30_000;

/**
 * Something the server does by itself when its time comes. It is asked every five minutes, for every Edition, and
 * says what it did, or null when there was nothing to do.
 *
 * Google can ask twice, even at the same time. So a task looks first for what it saved the last time, and saves that
 * it is done in one step with what it did.
 */
export type Task = (edition: Edition, now: Date) => Promise<string | null>;

/** A task that fails does not keep the others from running, and gets another chance five minutes later. */
export async function check(editions: Edition[], tasks: Record<string, Task>, now: Date): Promise<string[]> {
  const done: string[] = [];
  const problems: string[] = [];
  for (const [name, task] of Object.entries(tasks)) {
    for (const edition of editions) {
      try {
        const what = await task(edition, now);
        if (what) done.push(`${name}, ${edition.id}: ${what}`);
      } catch (error) {
        problems.push(`${name}, ${edition.id}: ${error}`);
      }
    }
  }
  if (problems.length) throw new Error([...problems, ...done].join('\n'));
  return done;
}
