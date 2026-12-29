# Nominees live in our own file, and TMDB only lends images

Each **Edition** has one file in this repo with its **Categories**, **Nominees**, **Films**, **Credits** and titles in both languages, all typed by us. Merging a pull request loads it into the app. Posters and photos come from TMDB, and nothing from TMDB ever goes into the repo. TMDB's terms allow its content to be kept for six months at most, and want all of it deleted if the licence ends. The history of a public repo can do neither.

## Considered Options

- **Titles from TMDB too**: less typing, but 10 of the 50 Films of 2026 have no usable Brazilian title there, and every title would expire or disappear along with the licence.
- **A screen in the app to edit Nominees**: easier to correct on the spot, but days of work for something used about once a year.
- **Copies of the posters in our own storage**: TMDB's terms do not clearly allow it, and the copies would have the same six-month limit.
- **IMDb's data and images**: its terms do not allow either in a public app.

## Consequences

- The addresses of the images are stored apart from the list, and delete themselves five months after the last load. After that, an Edition shows **Text Posters** unless someone loads it again.
- Ids for Nominees, Films and Categories are made once and saved in the file. A name can be corrected without touching anyone's **Ballot**, but an id must never be made again from the name.
- Phones load images straight from TMDB, which then sees each person's internet address. The privacy page has to say so.
- Correcting a typo takes a pull request, so it waits if the **Admin** is away.
