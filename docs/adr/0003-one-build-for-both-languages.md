# One build for both languages

The app is published once and switches between Brazilian Portuguese and US English in place, using the ngx-translate library instead of Angular's own translation system. **Category** names and **Film** titles come from the database, so the app has to know the language while it runs anyway. Changing this later means touching every text in the app.

## Considered Options

- **Angular's own translations, one build per language**: a missing text can fail the build. But switching loads another address, shared links open in the sender's language, and each language gets its own service worker, which puts reminders and the installed app at risk.
- **Angular's own translations, loaded at startup**: one build, but switching reloads the page.
- **Transloco instead of ngx-translate**: works the same way, but was still developed against Angular 21 when we chose.

## Consequences

- Nothing in the build notices a missing translation, so a test of ours must fail when a text exists in only one language.
- The translation files must be added to the service worker's list, or people without a connection see untranslated keys.
- Dates and numbers do not follow the language by themselves. Each one needs the current language passed to it.
