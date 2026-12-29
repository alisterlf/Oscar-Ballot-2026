# Awards Ballot, on a subdomain we already own

The app is called Awards Ballot in both languages and lives at `awards-ballot.alister.dev`. "Oscar" and "Academy Awards" are trademarks of the Academy, and Google tells apps that use its sign-in not to pick names that may be confused with another organization's brand, so both stay out of the name, address and icon. Descriptive text can still mention the Oscars, with a line saying we are not affiliated with the Academy. The Firebase project id uses the same word and can never be changed.

## Considered Options

- **Academy Awards Ballot**: says exactly what the app is, but the Academy asks for written consent to use its mark in a title. Whether that covers a free app is unclear, and renaming after launch means going through Google's review again.
- **An invented name on its own domain**, such as Cinepalpita: easier to find by searching, but needs explaining in English and costs a yearly domain.
- **Firebase's free address**: Google wants a domain the owner controls, and a developer reported being refused with one.

## Consequences

- The app and its sign-in depend on `alister.dev` being renewed.
