# The day the Nominees are announced

For the owner and Claude. The Academy announces the 2027 Nominees on **Thursday, January 21, 2027**, and the app has to show them the same day.

**The time is not known yet.** On December 29, 2026, the Academy's [key dates](https://www.oscars.org/99th-oscars-and-academy-key-dates) and its [shortlists release](https://press.oscars.org/news/99th-oscarsr-shortlists-12-award-categories-announced) gave only the day. In 2026 it was 10:30 and 10:41 in Brasília. In January, Brasília is 5 hours ahead of Los Angeles (PT) and 2 ahead of New York (ET).

## What is ready

`editions/2027.draft.json` has the 24 Categories, the 118 Films of the Academy's shortlists and 18 favorites, with ids, titles and colors. Its 12 shortlisted Categories already have everyone on the list as a Nominee, with the country or the song. No load reads a draft, so none of it is in the app, and a test makes sure of that. The repo is public, so anyone can read it there.

## The week before

1. **Claude** looks up the time on the Academy's site, and tells the owner in Brasília's.
2. **Claude** looks again for what was missing: IMDb ids on Wikidata, and Brazilian titles. The list is in [issue 74](https://github.com/alisterlf/awards-ballot/issues/74).
3. **The owner** checks the Brazilian titles that changed.
4. **Claude** checks that the app is already waiting for 2027 ([issue 73](https://github.com/alisterlf/awards-ballot/issues/73)). Without it, the list is loaded and the Ballot still shows 2026.

## On the day

| | Who | What | Time |
| --- | --- | --- | --- |
| 1 | Owner | Gives Claude the Academy's press release, as a PDF or as text. The Academy's site refuses some of Claude's requests | Not timed |
| 2 | Claude | [Fills in the file](#filling-in-the-file), and runs `npm run load` until there is no **Stop** | About 1 minute |
| 3 | Claude | Reads the file back against the release, every name and title, and opens the pull request | Seconds to read it back |
| 4 | GitHub | Runs the tests and makes the temporary link | 2 to 3 minutes |
| 5 | Owner | Compares `/nominees/2027` on that link with the release, on a phone | Not timed |
| 6 | Owner | Tells Claude to merge | |
| 7 | GitHub | Publishes | 2 to 3 minutes |
| 8 | Owner | Opens the live app, and sends the address to friends and family | Not timed |

**Only this has to be right on the day:** the 24 Categories, the names and the Films. The rest can come later the same day, in another pull request. If GitHub is not working, [load from a computer](../editions/README.md#loading-from-a-computer).

### Filling in the file

1. Rename `2027.draft.json` to `2027.json` with `git mv`.
2. In the 12 Categories with a shortlist, delete whoever was not nominated and add the Credits. Fill in the other 12.
3. Add the Films nobody expected, with the title exactly as the Academy writes it. Leave out the Brazilian title and the IMDb id until someone finds them.
4. Delete the Films that got no Nominee. The report names each one, as `No Nominee for the Film`. **It only warns, so a Film left behind would be published.**

Four things to watch for:

- **The ids** are the Category and the Film, as in `sound-digger`. For acting and Directing, the Category and the person, as in `leading-actor-ethan-hawke`. For songs, the Category and the song.
- **Someone nominated twice in one Category**, which actors can be from 2027 on, needs the Film in both ids: `supporting-actor-NAME-digger`.
- **A favorite is not from the Academy.** Compare the title of the 18 with the release.
- **The report must not say** that a Category "usually has" another number, or that two Films "have the same color". The first is usually someone left over from the shortlist. For the second, change the color of the Film that was just added.

## After publishing

1. **Claude** looks up the IMDb ids of the people on Wikidata. Without one, there is no photo in acting and Directing.
2. **Claude** looks for the Brazilian titles and ids of the Films nobody expected, and for the roles in animated films, documentaries and shorts, on the Films' own sites.
3. **The owner** checks the new titles, and one YouTube video for each song.
4. Each correction is a pull request, as on the day.

## The trial

On December 29, 2026, Claude did steps 2 and 3 with a made-up announcement in the Academy's format: 125 Nominees, 3 Films nobody expected, and one person nominated twice in the same Category. It took 67 seconds from the text to a file ready for the pull request, with no difference in the 362 names, titles and countries. The checks caught the repeated id and two repeated colors, which are the warnings above. The real release has more text around the names, so expect a few minutes.

- **Steps 4 and 7** were not repeated. The times are from the ten latest runs of each. The 2026 list went live by this same path.
- **Steps 1, 5 and 8** are the owner's, and were not tried.
- **Looking up people's ids** was tried with the real names of 2026: 212 of 230 found in 18 seconds, none of them wrong. On January 21 there will be fewer, because Wikidata fills in over the following weeks.
