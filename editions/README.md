# The Nominees of each Edition

One file per Edition, typed from the Academy's announcement. A pull request checks it and loads it into the test project. Merging loads it into the live app. Why it works this way is in [the decision record](../docs/adr/0004-nominees-in-our-own-file.md).

## Changing a file

1. Edit it and run `npm run load`, which only checks. A **Stop** keeps the list from being loaded. Everything else is a reminder.
2. Open a pull request, and compare `/nominees/2026` on its temporary link with the announcement. It asks for a sign-in.
3. Merge it.

A file with another name, such as `2027.draft.json`, is not loaded. Use one to get Films ready before the announcement. The steps for that day are in [the runbook](../docs/announcement-day-runbook.md).

## What goes in

- **Ids** are ours. Make each one once and never change it, even when the name it came from was wrong, because Ballots, Winners, Comments and Watched marks point to it.
- **`title`**: `en-US` is the Academy's, exactly as it writes it. `pt-BR` is the Brazilian one. Leave `pt-BR` out until someone confirms it, and the app shows the Academy's. If there is no Brazilian title, repeat the Academy's there. Never translate one.
- **`credits`**: the people the Academy names, in its order. Leave `roles` empty (`[]`) until the Film's own site or another good source confirms what the person did. The roles are listed in [nominee-list.ts](../src/app/nominees/nominee-list.ts).
- **`imdb`**: from [Wikidata](https://www.wikidata.org), or pasted by hand. Never collect data from IMDb.
- **`youtube`**: only the video's id, such as `yebNIHKAC4A`.
- **`colors`**: the Text Poster's background and letters. A Film keeps its pair for good, and two Films in the same Category need different ones.
- **Nothing from TMDB**, not even a title.

## After it is published

| What happened | What to do |
| --- | --- |
| A name or title was misspelled | Correct the text, and leave the id alone |
| The Academy took a Nominee out | Add `"withdrawn": true` to it |
| It was never nominated: our mistake | Delete it, and add `"removed": [{ "id": "…", "reason": "…" }]` at the end of the file |

## Loading from a computer

For when GitHub is not working. It needs the Google Cloud command line and an account that can change the project. The first command opens a Google sign-in, and is only needed once on each computer.

```
gcloud.cmd auth application-default login
npm.cmd run load -- alister-ballot
```

Windows PowerShell blocks both commands without the `.cmd`. On other systems, leave it out.

## Images

`npm run load:images -- <project>` asks TMDB where each poster and photo is, and saves only the addresses, apart from the list. They stop working five months later unless it runs again, which every merge does. It needs the key in `TMDB_TOKEN`, a GitHub secret. Without it, nothing is asked.

If TMDB says no, removing the key is not enough: also delete the documents in the `images` collection of both projects, in the Firebase console.

## The Winners of 2026

`2026.winners.json` has the real Winners, for the rehearsal and the tests. It is not loaded into the app. They are in the order of the Categories, not the order of the night.
