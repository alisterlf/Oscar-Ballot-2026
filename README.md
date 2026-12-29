# Awards Ballot

A free game for friends and family: pick who you think will win each Oscar, and who you are cheering for. It will be open for the 2027 Oscars at [awards-ballot.alister.dev](https://awards-ballot.alister.dev), in Brazilian Portuguese and US English.

Not affiliated with the Academy of Motion Picture Arts and Sciences.

The app is being rebuilt. The plan and every decision are in [the map](https://github.com/alisterlf/awards-ballot/issues/1), the words we use are in [GLOSSARY.md](GLOSSARY.md), and the choices that are hard to undo are in [docs/adr](docs/adr).

## Working on it

It needs Node 24.15 or newer. The local test database also needs Java 25.

```
npm ci
npm ci --prefix functions
npm run build       # once: the emulators serve the built app
npm run emulators   # local sign-in and database, in one terminal
npm start           # the app, in another, at http://localhost:4200
```

| Command | What it checks | Needs Java |
| --- | --- | --- |
| `npm test` | Logic, the Nominees, the scoring rules, the server's rules, and texts missing in one language | No |
| `npm run test:rules` | Who can read and change what in the database | Yes |
| `npm run test:app` | The built app in Chrome, with the server code and a fake Google sign-in. Run `npm run build` first | Yes |

## Where things are

| Path | What it has |
| --- | --- |
| `editions` | The Nominees of each Edition, and [how to change them](editions/README.md) |
| `load` | Checks the Nominees and saves them in the database |
| `scoring` | The rules for points, ties and Leaderboards, for the app and the server |
| `src/app/ballot` | Filling in a Ballot: the picks, the Lock and the screens |
| `src/app/films` | The Films page, and the Watched mark there and in each Category |
| `src/app/others` | After the Lock: the list of people, and the Ballot of one of them, compared with the own one |
| `src/app/totals` | How many people picked each Nominee |
| `src/app/navigation` | The bottom bar and its tabs |
| `src/app/backend` | The only code in the app that uses Firebase |
| `src/app/winners` | Entering who won, for the Admin and the Scorekeepers |
| `src/app/people` | Waiting for approval, and the Admin's list of people |
| `functions` | [The server code](functions/README.md), such as approving people and erasing an account |
| `public/i18n` | Every text, in both languages |
| `firestore.rules` | The access rules |
| `tests` | Tests for the texts, the scoring, the server's rules, the access rules and the whole app |
| `safeguards` | The spending cutoff and the daily copy, published separately. If billing was cut, see [the runbook](docs/spending-cutoff-runbook.md) |

## Trying what happens after the Lock

On the live app, without waiting for the Ceremony or changing anything for other people. It needs the Google Cloud command line and an account that can change the project. In PowerShell:

```
gcloud.cmd auth application-default login
npm.cmd run trial -- alister-ballot 20
```

This makes a made-up Edition whose picks close in 20 minutes. Only a tab opened at `/?edition=trial` shows it, until that tab is closed. Everyone who is approved can play in it from there. Run it again to change the time, also with a negative number. When you are done, erase it with everything people did in it:

```
npm.cmd run trial -- alister-ballot erase
```

## Publishing

- Every pull request runs all the tests and gets a temporary link on the test project, `alister-ballot-test`.
- Merging to `main` publishes to the live project, `alister-ballot`. Only there does the server code run.
- Both also load the Nominees in `editions`, unless a check finds a mistake.
- No Google key is stored. GitHub proves which repo and branch it is running from.
