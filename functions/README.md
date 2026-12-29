# Server code

What the app cannot do by itself, on the phone. It is published by merging to `main`, like the rest of the app.

| Function | Who calls it | What it does |
| --- | --- | --- |
| `eraseAccount` | The app | Erases whoever is calling, at once and with no undo |
| `join` | The app | Makes whoever is calling a Pending User, unless 50 people are already waiting |
| `decideAboutPeople` | The app, only for the Admin | Approves, blocks or unblocks one or more people, and picks or removes Scorekeepers. It skips whoever is no longer where the Admin saw them, because the list on the phone can be old |
| `groups` | The app | Everything about Groups: creating, opening, joining, leaving, and what only the Group Owner may do. One function for all of it, so that only the first request of a visit waits for it to start |
| `enterWinners` | The app, only for the Admin and the Scorekeepers | Says who won a Category from now on, and makes the Leaderboards again. Refused before the Lock |
| `everyFiveMinutes` | Google, one minute after each five | What the server does by itself when its time comes. Today, the Totals and the first Leaderboards, after the Lock |
| `cleanUpAccounts` | Google, every day at 04:00 in Brasília | Erases people who signed in and did not finish joining in 7 days, and data left without a sign-in record |

## Erasing a person

It erases the data, adds the internal id to `deleted-accounts/` in the bucket of the daily copies, and then erases the sign-in record. If a step fails, the app says so, and trying again finishes the work. If the person gives up halfway, the daily cleanup finishes it once their data is gone.

**[stored.ts](src/accounts/stored.ts) is the only place that knows what the database holds about people.** If you add a collection, add a line there. Tests fail until you do, both for a collection in the access rules and for one that only the server saves, as long as a test of the whole app fills it.

## Approving and blocking

**An Approved User is whoever has a public card,** `cards/{id}`: the display name and the photo, and nothing else. The server makes it on approval, and removes it on blocking and erasing. The access rules look for it on every request, with `isApproved()`, so blocking works at once.

The Profile, `users/{id}`, has the email, the approval, when it was last given or taken away, and the role. Only the person and the Admin read it.

| Role | How someone gets it | How it ends |
| --- | --- | --- |
| `admin` | The owner's command, below. There is only one | The command makes someone else the Admin |
| `scorekeeper` | The Admin picks them in the list of people. There can be several | The Admin removes them, or blocks them, which is for good. They are refused from then on, because the role is read each time |

**[blocking.ts](src/people/blocking.ts) is the only place that says what blocking does to each part.** Like `stored.ts`, it has one line for each collection, and a test fails until a new one is there.

### Making the Admin

For the owner, after joining in the app with that Google account. In the folder of this repo, in PowerShell:

```
npm.cmd ci --prefix functions
gcloud.cmd auth application-default login
npm.cmd run make-admin --prefix functions -- alister-ballot THE-EMAIL
```

It also approves that person. If someone else was the Admin, they no longer are, and stay approved.

## Groups

`groups/{id}` has the name and `members`, their internal ids, the longest in the Group first. **The first one is always the Group Owner,** so a Group passes on by taking the first one out. The rules are in [groups.ts](src/groups/groups.ts).

- **The invite is in `invites/{token}`,** a collection that no phone can read. The server tells the link only to the Group Owner. Replacing it erases one document and makes another in the same step.
- **A Pending User who opens an invite** gets it saved in their Profile, as `invites`. `letIn()` in people.ts uses it on approval, through blocking.ts. What did not work stays there with the reason, so that the app can tell them.
- **Limits:** 200 people in a Group, and 20 Groups for one person.
- **Reads:** the list of someone's Groups is one for each Group. Opening one is two for each person in it, plus three.

## Winners and Leaderboards

The rules for the points are in [scoring.ts](../scoring/scoring.ts), and [points.ts](src/points/points.ts) says when they are counted.

| In the database | What it has | Who reads it |
| --- | --- | --- |
| `editions/{edition}`, as `announcements` | Every Winner that was sent, oldest first: `{ category, winners, at }`. A correction adds one, and an empty list takes a Winner back | Everyone signed in |
| `editions/{edition}/leaderboards/everyone` | `players`, `latest` and the first 100 `rows` | Approved Users |
| `editions/{edition}/leaderboards/{group}` | `latest`, `rows` and `noPredictions`, who has no place. Each row also has `tiebreakNominees` | Who is in the Group, and the Admin |
| `editions/{edition}/places/{person}` | The person's own row among everyone | Only that person |
| `editions/{edition}/counts/latest` | The number of the last count | Nobody |

- **Every change counts everything again,** from the start. Without a Winner there are no places: only `players` and, if the only Winner was taken back, `latest`.
- **Two changes at the same time both count.** Each count takes a number before it reads anything, and stops saving when a newer one has started. So the last one to start always reads every change, and its result is the one that stays.
- **After someone is approved, blocked or erased,** or a Group gets or loses someone, everything is counted again with `countEverythingAgain`. It only counts Editions that already have Leaderboards.
- **`latest` is in each Leaderboard,** so the card with the last Winner always matches the points below it. The Edition can have a Winner a moment before the Leaderboards do.
- **If the count fails,** the Winner is already saved, and the phone offers to count again.

**How long it takes,** from the request to the saved Leaderboards, measured on 2026-12-29 against the database of the test project, from a home connection: 0.3 to 0.5 seconds with 100 Ballots, and 2.8 to 5.4 seconds with 3,000 Ballots and 630 Groups.

### Trying it before the Ceremony

For the owner. In the folder of this repo, in PowerShell:

```
gcloud.cmd auth application-default login
npm.cmd run try-winners -- alister-ballot 2026 start
npm.cmd run try-winners -- alister-ballot 2026 finish
```

The first one closes the picks of that Edition for everyone. The second one erases its Winners and Leaderboards, and opens the picks again until the same Ceremony time as before. It refuses to erase Winners that were entered without `start`.

## The check every five minutes

`everyFiveMinutes` asks each of its tasks, for every Edition with a Ceremony time, whether there is something to do. The list is in [clock/functions.ts](src/clock/functions.ts).

- **Adding one:** write its rules in a file of its own, as in [totals.ts](src/clock/totals.ts), and add a line to the list. It gets the Edition, with its Lock, and the time.
- **It can run twice,** even at the same time. So a task saves that it is done in the same step as what it did, and looks for that first. Save which Lock it was for too, because a Ceremony can move.
- **If one fails,** the others still run, the log has an error, and it is asked again five minutes later.
- **Not at the same second as the Lock:** it runs at 22:56, not at 22:55, and the Totals wait 30 seconds more after the Lock, for the last picks to arrive.

**What it costs:** nothing, at the prices of December 2026. It runs about 8,900 times a month, and reads a few documents each time. That is far below what is free: 2 million runs a month and 50,000 reads a day. It is the third scheduled job of this billing account, which are all free. **A fourth one would cost US$0.10 a month**, so put new things that run on time in here.

**The Totals**, `totals/{edition}`, are counted once. Whoever is approved later is not in them, and whoever is blocked or leaves later still is. They have no names.

## Adding a function

1. Make a folder in `src/` for the subject. Keep the rules in a file that knows nothing about Google, as in [accounts.ts](src/accounts/accounts.ts), and Google in another one.
2. Start its options with `...DEFAULTS`, from [defaults.ts](src/defaults.ts): São Paulo, at most one instance, and little memory.
3. Say which `serviceAccount` it runs as, with its whole address. One that only reads and saves in the database can use `game-server`. Anything else needs its own, with only the roles it needs: the owner creates it, and lets `github-deploy` use it. Without one, it would run as the identity that builds the code.
4. Export it in [index.ts](src/index.ts).

It can import code from the rest of the repo, such as `../../scoring/scoring.ts`. Everything is packed into one file before it is published.

## Testing

| Where | What | Needs Java |
| --- | --- | --- |
| `tests/functions` | The rules, with Google in memory. Part of `npm test` | No |
| `tests/app` | The app and the functions together, against the emulators. Part of `npm run test:app` | Yes |

**On a pull request**, GitHub runs both. The temporary link does not have the functions, because the test project is on the free plan: there, joining and "Erase my account" say that they did not work, and nobody can be approved. No test sees the real roles, so a change to roles has to be tried on the live app.

To run them on your computer, install the packages of this folder too, with `npm ci --prefix functions`.

## What exists in Google Cloud

| Identity on `alister-ballot` | What it can do |
| --- | --- |
| `game-server` | `join`, `decideAboutPeople`, `groups`, `enterWinners` and `everyFiveMinutes`. The custom role `gameServer`: read, save and erase documents. It cannot reach sign-in records or the copies |
| `erase-accounts` | `eraseAccount` and `cleanUpAccounts`. The custom role `accountEraser`: read, save and erase documents, and read and erase sign-in records. It saves because a Group passes on when its Group Owner erases the account. In the backup bucket: only create files inside `deleted-accounts/`. It cannot read the copies |
| `github-deploy` | Publishes. The custom role `functionsPublisher`: create and change functions and their schedule. It can only run them as the two above, or as the identity below. It can see whether billing is on, but not change it, and it has no access to the copies |
| The default compute identity | Builds the code: reads it, saves the image and writes the build log. Google had made it an Editor of the whole project, and that was removed |

Old images are deleted after a day.
