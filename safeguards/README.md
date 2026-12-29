# Safeguards

What keeps Awards Ballot from spending more than planned, and from losing people's Ballots if it does: the **spending cutoff** and the **daily copy**.

If billing was cut or data was lost, go to [the runbook](../docs/spending-cutoff-runbook.md).

## The spending cutoff

A small private service that Google calls several times a day with how much `alister-ballot` has spent.

| Spent | About | What it does |
| --- | --- | --- |
| 50% of the budget | US$5 | Turns live updates off in every Edition, once per budget period. If the Admin turns them back on, they stay on |
| 80% of the budget | US$8 | Keeps the last copy for 30 days, then cuts billing |

- **Budgets:** R$56 in total until 2027-03-31, then R$5.60 a month, about US$1, with the same percentages. The monthly one already exists, but is ignored until 2027-04-01, because Google cannot start a monthly budget later.
- **This is not a hard limit.** Google's figures can be a day or more late. That is why it cuts at 80%.
- **A failure never prevents the cut.** If live updates or the copy fail, billing is cut anyway and the error is reported.

For the app, in each `editions/{edition}`:

- `liveUpdates`: `false` means the app must not listen for changes. Missing means on.
- `liveUpdatesStoppedAt`: when the cutoff last did it. Only the cutoff writes it.

## The daily copy

Every day at 20:30 in Brasília, Cloud Scheduler asks Firestore to export everything to the bucket `alister-ballot-backup`. There is no code of ours in it. On the day of the Ceremony that is just after the Lock, so the copy has every final Ballot.

| In the bucket | What | Deleted after |
| --- | --- | --- |
| `2027-01-20T23:30:00_12345/` | A daily copy | 7 days |
| `kept/` | The last copy before billing was cut | 30 days |
| `deleted-accounts/` | One empty file per deleted account, named with its internal id | 40 days, when no copy can still have that account |

Nothing writes to `deleted-accounts/` yet. The part of the app that deletes accounts will need permission to create files there, and nothing else.

## What exists in Google Cloud

It is all in `alister-ballot-backup`, so it keeps working after billing is cut on the live project.

| What | Name |
| --- | --- |
| Cloud Run service | `spending-cutoff` |
| Pub/Sub topic and subscription | `budget-alerts`, `budget-alerts-cutoff` |
| Cloud Scheduler job | `daily-copy` |
| Email when something fails | "The spending cutoff or the daily copy failed" |

| Identity | What it can do |
| --- | --- |
| `spending-cutoff` | On the live project, the custom role `spendingCutoff`: unlink billing, and read and change documents that already exist. Firestore cannot limit that to Editions. In the bucket: read and create files |
| `daily-copy` | On the live project, the custom role `dailyCopy`: start an export |
| `budget-push` | Call the service |
| The live project's Firestore | Create and list files in the bucket. It cannot read or delete copies |

None of them has a role on the billing account. Unlinking a project needs only a permission on that project. The identity that publishes the app has none of these roles.

## Working on it

It needs Node 24.15 or newer, and `gcloud` signed in as the owner. GitHub does not run these tests or publish this folder.

```
npm ci
npm test
npm run deploy                                    # keeps the current settings
npm run deploy -- --update-env-vars ARMED=true    # it cuts for real
npm run deploy -- --update-env-vars ARMED=false   # it only says what it would do
npm run simulate -- 45                            # pretends R$45 was spent
npm run simulate -- 5 monthly                     # the same, for the monthly budget
```

A simulated message is marked as a test, so it never changes anything, even when the cutoff is armed. Read the answer in the log, with the command at the end of the runbook.

`--no-build` runs these files as they are, without Cloud Build or a container image. It is still a preview feature at Google.
