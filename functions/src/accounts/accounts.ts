const TIME_TO_JOIN = 7 * 24 * 60 * 60 * 1000;

/** What Google keeps about people. Every step can be repeated. */
export interface People {
  eraseData(id: string): Promise<void>;
  /** After a restore, whatever listed people had before being listed is erased again. */
  listAsDeleted(id: string): Promise<void>;
  eraseSignIn(id: string): Promise<void>;

  /** The ids of everyone with a Profile. */
  joined(): Promise<string[]>;
  /** The ids of everyone with a public card. */
  withCard(): Promise<string[]>;
  signIns(): Promise<{ id: string; createdAt: Date }[]>;
  /** Null for someone without a Profile. */
  joinedAt(id: string): Promise<Date | null>;
  hasSignIn(id: string): Promise<boolean>;
}

/**
 * If a step fails, calling it again finishes the work. The sign-in record goes last: without it,
 * the person could not come back to try again.
 */
export async function eraseAccount(id: string, people: People): Promise<void> {
  await people.eraseData(id);
  await people.listAsDeleted(id);
  await people.eraseSignIn(id);
}

/**
 * Erases people who signed in and did not finish joining in time, and data left without a sign-in
 * record: a phone that was already signed in can still save things for up to an hour after the
 * account is erased, and an approval on its way can leave a public card.
 */
export async function cleanUp(people: People, now: Date): Promise<{ neverJoined: number; leftBehind: number }> {
  const joined = new Set(await people.joined());
  const withCard = await people.withCard();
  const signIns = await people.signIns();
  const signedIn = new Set(signIns.map(({ id }) => id));

  // The two lists are read one after the other, so someone can sign in or join in between.
  // That is why each person is checked again right before being erased.
  const neverJoined = await eraseEach(
    signIns.filter(({ id, createdAt }) => !joined.has(id) && +now - +createdAt >= TIME_TO_JOIN).map(({ id }) => id),
    async (id) => !(await people.joinedAt(id)),
    people,
  );
  const leftBehind = await eraseEach(
    [...new Set([...joined, ...withCard])].filter((id) => !signedIn.has(id)),
    async (id) => !(await people.hasSignIn(id)),
    people,
  );

  const problems = [...neverJoined.problems, ...leftBehind.problems];
  if (problems.length) {
    const total = problems.length + neverJoined.erased + leftBehind.erased;
    throw new AggregateError(problems, `Could not erase ${problems.length} of ${total} people. The first problem: ${problems[0]}`);
  }
  return { neverJoined: neverJoined.erased, leftBehind: leftBehind.erased };
}

async function eraseEach(ids: string[], isStillDue: (id: string) => Promise<boolean>, people: People): Promise<{ erased: number; problems: unknown[] }> {
  let erased = 0;
  const problems: unknown[] = [];
  for (const id of ids) {
    try {
      if (!(await isStillDue(id))) continue;
      await eraseAccount(id, people);
      erased++;
    } catch (problem) {
      problems.push(problem);
    }
  }
  return { erased, problems };
}

/** A restored copy brings back people who left after it was made. This erases them again. */
export async function eraseRestored(listed: { id: string; at: Date }[], people: People): Promise<number> {
  let erased = 0;
  for (const { id, at } of listed) {
    const joinedAt = await people.joinedAt(id);
    if (joinedAt && joinedAt > at) continue;
    await people.eraseData(id);
    erased++;
  }
  return erased;
}
