import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { NomineeList } from '../src/app/nominees/nominee-list.ts';
import { check } from './check.ts';
import { openDatabase, readNominees, saveNominees } from './database.ts';
import { pathOf, readEditionFiles, toNomineeList } from './edition-file.ts';

// npm run load                       only checks the files in editions/
// npm run load -- --since <commit>   also compares them with the ones in that commit
// npm run load -- <project>          compares them with what is published there, and saves them
// npm run load -- <project> --shared the same, for a database shared by pull requests, where a Nominee
//                                    that is not in the file may just come from another one
const { values, positionals } = parseArgs({ allowPositionals: true, options: { since: { type: 'string' }, shared: { type: 'boolean' } } });
const database = positionals[0] ? openDatabase(positionals[0]) : null;

async function published(edition: string): Promise<NomineeList | null> {
  if (values.since) return inCommit(values.since, pathOf(edition));
  return database && !values.shared ? readNominees(database, edition) : null;
}

function inCommit(commit: string, path: string): NomineeList | null {
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' });
  return git('ls-tree', '--name-only', commit, '--', path) ? JSON.parse(git('show', `${commit}:${path}`)) : null;
}

function report(text: string): void {
  console.log(text);
  // GitHub shows this file on the page of the run.
  if (process.env['GITHUB_STEP_SUMMARY']) appendFileSync(process.env['GITHUB_STEP_SUMMARY'], `${text}\n`);
}

const files = readEditionFiles();
let stopped = false;
for (const [edition, file] of files) {
  const { stops, warnings } = check(file, await published(edition));
  report(`\n### Nominees of ${edition}\n`);
  for (const stop of stops) report(`- **Stop:** ${stop}`);
  for (const warning of warnings) report(`- ${warning}`);
  if (!stops.length && !warnings.length) report('Nothing to fix.');
  stopped ||= stops.length > 0;
}

// Nothing is saved while any of the files has a mistake.
if (stopped) process.exitCode = 1;
else if (database)
  for (const [edition, file] of files) report(`\n${edition}: ${(await saveNominees(database, edition, toNomineeList(file))) ? 'saved' : 'already there, nothing changed'}`);
