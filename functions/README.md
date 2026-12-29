# Server code

What the app cannot do by itself, on the phone. It is published by merging to `main`, like the rest of the app.

| Function | Who calls it | What it does |
| --- | --- | --- |
| `eraseAccount` | The app | Erases whoever is calling, at once and with no undo |
| `cleanUpAccounts` | Google, every day at 04:00 in Brasília | Erases people who signed in and did not finish joining in 7 days, and data left without a sign-in record |

## Erasing a person

It erases the data, adds the internal id to `deleted-accounts/` in the bucket of the daily copies, and then erases the sign-in record. If a step fails, the app says so, and trying again finishes the work. If the person gives up halfway, the daily cleanup finishes it once their data is gone.

**[stored.ts](src/accounts/stored.ts) is the only place that knows what the database holds about people.** If you add a collection, add a line there. Tests fail until you do, both for a collection in the access rules and for one that only the server saves, as long as a test of the whole app fills it.

## Adding a function

1. Make a folder in `src/` for the subject. Keep the rules in a file that knows nothing about Google, as in [accounts.ts](src/accounts/accounts.ts), and Google in another one.
2. Start its options with `...DEFAULTS`, from [defaults.ts](src/defaults.ts): São Paulo, at most one instance, and little memory.
3. Give it its own `serviceAccount`, with its whole address and only the roles it needs. The owner creates it, and lets `github-deploy` use it. Without one, it would run as the identity that builds the code.
4. Export it in [index.ts](src/index.ts).

It can import code from the rest of the repo, such as `../../scoring/scoring.ts`. Everything is packed into one file before it is published.

## Testing

| Where | What | Needs Java |
| --- | --- | --- |
| `tests/functions` | The rules, with Google in memory. Part of `npm test` | No |
| `tests/app` | The app and the functions together, against the emulators. Part of `npm run test:app` | Yes |

**On a pull request**, GitHub runs both. The temporary link does not have the functions, because the test project is on the free plan: there, "Erase my account" says that it could not confirm. No test sees the real roles, so a change to roles has to be tried on the live app.

To run them on your computer, install the packages of this folder too, with `npm ci --prefix functions`.

## What exists in Google Cloud

| Identity on `alister-ballot` | What it can do |
| --- | --- |
| `erase-accounts` | The functions above. The custom role `accountEraser`: read and erase documents and sign-in records. In the backup bucket: only create files inside `deleted-accounts/`. It cannot read the copies |
| `github-deploy` | Publishes. The custom role `functionsPublisher`: create and change functions and their schedule. It can only run them as `erase-accounts`, or as the identity below. It can see whether billing is on, but not change it, and it has no access to the copies |
| The default compute identity | Builds the code: reads it, saves the image and writes the build log. Google had made it an Editor of the whole project, and that was removed |

Old images are deleted after a day.
