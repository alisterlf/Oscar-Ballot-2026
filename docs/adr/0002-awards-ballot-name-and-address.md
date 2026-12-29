# Awards Ballot, on a subdomain we already own

The app is called Awards Ballot in both languages and lives at `awards-ballot.alister.dev`. "Oscar" and "Academy Awards" are trademarks of the Academy, and Google tells apps that use its sign-in not to pick names that may be confused with another organization's brand, so both stay out of the name, address and icon. Descriptive text can still mention the Oscars, with a line saying we are not affiliated with the Academy.

Another live app, [AwardsBallot.com](https://awardsballot.com), takes picks for the Oscars, Golden Globes and Emmys, on a domain registered in 2019. We first chose the name believing no app had it. On 2026-12-29 the owner reviewed the clash and kept the name. The Firebase project ids do not use it, because `awards-ballot` already belongs to that app.

## Considered Options

- **Academy Awards Ballot**: says exactly what the app is, but the Academy asks for written consent to use its mark in a title. Whether that covers a free app is unclear, and renaming after launch means going through Google's review again.
- **An invented name**, such as Cinepalpita: no app or site was found with it, and it would be easier to find by searching, but it needs explaining in English. It was first turned down for the yearly cost of its own domain too, which a subdomain avoids.
- **Poster Ballot** or **CineCartela**: no app or site was found with either, but each makes sense in only one of our two languages.
- **Firebase's free address**: Google wants a domain the owner controls, and a developer reported being refused with one.

## Consequences

- The app and its sign-in depend on `alister.dev` being renewed.
- People who search for the name find AwardsBallot.com first, and may take one app for the other.
- Google's review could question the name, and the other app could complain. We found no trademark for it in Brazil or the US, but we searched TMview, which is not an official register. This is fact-finding, not legal advice.
- Changing the name after Google's review means going through the review again.
