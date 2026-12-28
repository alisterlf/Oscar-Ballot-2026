# Where do nominees, posters and Portuguese titles come from?

Research for [issue 4](https://github.com/alisterlf/Oscar-Ballot-2026/issues/4). Sources read on 2026-12-28. This recommends; the owner decides. Not legal advice.

## Answer

- **Nominees and Winners: type them in from the Academy's announcement.** It is the authority, and each Edition has only about 125 entries. Do not scrape its site.
- **Posters and Brazilian titles: TMDB.** It is free for non-commercial use, accepts the IMDb ids we have, and lists all 50 films in `awards.json`, shorts and documentaries included. Its Brazilian titles for those films are **not yet verified**, because that needs a key.
- **Stop using IMDb for data and posters.** Its terms do not allow either in a public app. All 125 current images load from IMDb's servers.
- **Wikidata: a backup for ids.** Free of restrictions, but thin in Portuguese and slow for short films.
- **Category names in Portuguese: write our own list of 24.** I found no official Academy translation. A proposal is in the Winners table.
- **Give every Nominee an id made by the app**, and check for duplicates by Edition + Category + film + person or song.
- **2026 had one tie**: Live Action Short Film has two Winners.

**Do first:** the owner applies for a TMDB key, describing the app as free, public and without ads. TMDB decides whether that is non-commercial, and we should know before January 21.

## Sources compared

| | TMDB | IMDb | Wikidata | The Academy |
| --- | --- | --- | --- | --- |
| Use in a free public app | Yes, if TMDB agrees it is non-commercial | No | Yes, any use | Facts only (my reading); no copying of the site |
| Credit required | Logo and a set notice | Not applicable | None | Not applicable |
| Posters | Yes | Not licensed to others | 1 of 50 films | No |
| Brazilian titles | Supported; coverage unverified | Not usable | 11 of 50 films | No |
| 2026 films found | 50 of 50 | 50 of 50 | 50 of 50 | All |

### TMDB

From the [API terms](https://www.themoviedb.org/api-terms-of-use) (last updated October 20, 2023), unless another source is linked:

- **Commercial use needs a paid agreement.** The [FAQ](https://developer.themoviedb.org/docs/faq) calls a project commercial when its main purpose is to make money for its owner. The terms sound stricter: their examples include ads and use on a "destination" website. TMDB makes the call and can revise it, so avoid ads, fees and donations.
- **Credit:** show the TMDB logo, less prominent than ours, plus the notice worded in section 3. The FAQ says it belongs in an About or Credits section.
- **Six-month limit:** nothing obtained from TMDB may be cached for longer. I read this as covering titles, poster addresses and images, offline PWA copies included. Past Editions need a refresh at least that often.
- **If the licence ends**, all TMDB content must be deleted. The app must still work without posters.
- **No derivatives.** I read this as: do not crop, stamp or combine posters. It is safest to leave them out of the shared image ([issue 5](https://github.com/alisterlf/Oscar-Ballot-2026/issues/5), [issue 18](https://github.com/alisterlf/Oscar-Ballot-2026/issues/18)).
- **No use with AI applications.**

**Hosting posters ourselves.** The terms neither clearly allow nor forbid it. A copy would count as cached content, with the six-month limit and the duty to delete. The [documented way](https://developer.themoviedb.org/docs/image-basics) is to build an address on `image.tmdb.org`. **Recommendation:** store only the poster path, load the image from TMDB, and show a plain title card when it fails. Visitors' browsers will then contact TMDB, which the privacy page should say.

**Poster copyright stays with the studios.** TMDB [claims no ownership](https://developer.themoviedb.org/docs/faq) of them and promises no protection from infringement claims. That risk belongs in [issue 6](https://github.com/alisterlf/Oscar-Ballot-2026/issues/6).

**Lookup by IMDb id works for films and people**, through [`/find`](https://developer.themoviedb.org/reference/find-by-id) with `external_source=imdb_id`. It also takes a language. The [limit](https://developer.themoviedb.org/docs/rate-limiting), around 40 requests a second, is far above our needs. Run it from an Admin import, so the key never reaches the public app.

**Portuguese:** titles accept [`pt-BR`](https://developer.themoviedb.org/docs/languages), but people's names are not translated. Posters can be asked for by language, [but not by country](https://developer.themoviedb.org/docs/image-languages), so a "Portuguese" poster may be the one from Portugal.

**Coverage tests, without a key:**

- Wikidata gives a TMDB id for all 50 films, and for all 25 people nominated for acting and directing. All 50 film ids are in TMDB's [public daily list](https://developer.themoviedb.org/docs/daily-id-exports) of December 27, 2026.
- Among the shorts and documentaries [shortlisted for 2027](https://press.oscars.org/news/99th-oscarsr-shortlists-12-award-categories-announced), 50 of 60 have an exact original-title match in that list. Titles only: common ones may be other films, and misses may be filed in another language.

### IMDb

- The [conditions of use](https://www.imdb.com/conditions) allow personal, non-commercial use, and forbid scraping without written consent.
- Its free data files [may not be republished or turned into an online film database](https://help.imdb.com/article/imdb/general-information/can-i-use-imdb-data-in-my-software/G5JTRESSHJBBHTGX).
- It says most of its photos [are licensed only to IMDb](https://help.imdb.com/article/imdb/general-information/can-i-use-a-photo-or-video-from-your-site-for-my-web-site-or-publication/G7V6PHXKDLLK7AS6), which cannot pass them on.
- Links to IMDb pages are allowed. The ids can stay as references: Wikidata publishes the same ones without restrictions.

### Wikidata

- All its data is [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing): free for any use, no credit needed.
- Only 11 of 50 films have a Brazilian Portuguese label. *Sentimental Value* and *Train Dreams* have none, though [Brazilian press](https://www.cnnbrasil.com.br/entretenimento/oscar-2026-confira-a-lista-completa-dos-indicados/) used "Valor Sentimental" and "Sonhos de Trem".
- 19 of the 24 Categories have one, some out of date: International Feature is still "filme estrangeiro".

### The Academy

- Its [terms](https://www.oscars.org/legal/terms-of-use) forbid copying the site, by robot or by hand. I read typing in the facts (who was nominated, who won) as different from copying pages or images. Confirm it in issue 6.
- The [2026 press release](https://press-files.oscars.org/sites/default/files/2026-01/98th_oscars_nominations_announced.pdf) had the full list on the day, with everyone's credits.

## Hard cases

- **Songs:** TMDB has no song entries that I found. Take the title and songwriters from the Academy, the poster from the film, and add the YouTube link by hand.
- **Short films:** covered by TMDB (15 of 15 for 2026).
- **Casting:** the entry is the film, and the casting directors are credits. For 2027, [up to three](https://press.oscars.org/news/awards-rules-and-campaign-promotional-regulations-approved-99th-oscarsr) can receive the award.
- **International features:** from 2027 [the film is the nominee](https://press.oscars.org/news/awards-rules-and-campaign-promotional-regulations-approved-99th-oscarsr), and some films qualify through festivals instead of a country. Store the country as an optional detail.

## What identifies a Nominee

**Use an id made by the app**, created at import and never changed. IMDb, TMDB and Wikidata ids are details stored beside it. Ballots, Comments and Winners point only to the app's id.

**On import, refuse duplicates of Edition + Category + film + entrant.** The entrant is the person for acting and Directing, the song for Original Song, and empty elsewhere.

| Key tried on the 125 Nominees | Clashes |
| --- | --- |
| Film only | 2 (such as Del Toro and Penn, both in *One Battle After Another*) |
| Film + person or song | 0 |

- **Person only fails in 2027.** Actors [can now be nominated for several performances](https://press.oscars.org/news/awards-rules-and-campaign-promotional-regulations-approved-99th-oscarsr) in one Category.
- **Film only fails for songs.** Two songs from one film may be nominated ([Rule Nineteen](https://www.oscars.org/sites/oscars/files/2026-05/99th_oscars_complete_rules.pdf)).
- **Winners must be a list**, because a tie gives both the award (Rule Five, same document).
- **Mark, do not delete, a withdrawn Nominee.** One declared ineligible is not replaced (Rule Five).
- **"Watched" belongs to the film**, not the Nominee, as in the current app.

## Speed on January 21

- **The Academy: minutes.** In 2026 it announced at [5:30 and 5:41 a.m. Pacific](https://press-files.oscars.org/sites/default/files/2026-01/98th_oscars_nominations_announced.pdf), 10:30 and 10:41 in Brasília. The 2027 date is [confirmed but subject to change](https://www.oscars.org/99th-oscars-and-academy-key-dates); I found no time.
- **TMDB: probably already there**, judging by the shortlist test.
- **Wikidata: days.** Of eight films sampled, four had no entry until after the 2026 announcement. The slowest came [nine days later](https://www.wikidata.org/w/index.php?title=Q137946905&action=history).

**Plan:** load the films [shortlisted on December 15](https://press.oscars.org/news/99th-oscarsr-shortlists-12-award-categories-announced) (12 Categories) in advance and check their Brazilian titles. On the day, pick the Nominees, look up what is missing, review, publish.

**Trap:** the Academy's [2027 page](https://www.oscars.org/oscars/ceremonies/2027) currently shows the 2026 list and Winners.

## 2026 Winners

From the Academy's [ceremony page](https://www.oscars.org/oscars/ceremonies/2026), checked against its [awards database](https://awardsdatabase.oscars.org/). Both agree on all 24 Categories, and both record the tie.

"Film id" and "Person id" are IMDb ids from `awards.json`. Portuguese names are my proposal, based on Brazilian usage.

| Category | Proposed pt-BR name | Winner | Film id | Person id |
| --- | --- | --- | --- | --- |
| Best Picture | Melhor Filme | One Battle After Another | tt30144839 | |
| Directing | Melhor Direção | Paul Thomas Anderson, One Battle After Another | tt30144839 | nm0000759 |
| Actor in a Leading Role | Melhor Ator | Michael B. Jordan, Sinners | tt31193180 | nm0430107 |
| Actress in a Leading Role | Melhor Atriz | Jessie Buckley, Hamnet | tt14905854 | nm2976580 |
| Actor in a Supporting Role | Melhor Ator Coadjuvante | Sean Penn, One Battle After Another | tt30144839 | nm0000576 |
| Actress in a Supporting Role | Melhor Atriz Coadjuvante | Amy Madigan, Weapons | tt26581740 | nm0001496 |
| Original Screenplay | Melhor Roteiro Original | Sinners | tt31193180 | |
| Adapted Screenplay | Melhor Roteiro Adaptado | One Battle After Another | tt30144839 | |
| Casting | Melhor Direção de Elenco | One Battle After Another | tt30144839 | |
| Cinematography | Melhor Fotografia | Sinners | tt31193180 | |
| Film Editing | Melhor Montagem | One Battle After Another | tt30144839 | |
| Production Design | Melhor Design de Produção | Frankenstein | tt1312221 | |
| Costume Design | Melhor Figurino | Frankenstein | tt1312221 | |
| Makeup and Hairstyling | Melhor Maquiagem e Penteados | Frankenstein | tt1312221 | |
| Sound | Melhor Som | F1: The Movie | tt16311594 | |
| Visual Effects | Melhores Efeitos Visuais | Avatar: Fire and Ash | tt1757678 | |
| Music (Original Score) | Melhor Trilha Sonora Original | Sinners | tt31193180 (see below) | |
| Music (Original Song) | Melhor Canção Original | "Golden", KPop Demon Hunters | tt14205554 | |
| Animated Feature Film | Melhor Filme de Animação | KPop Demon Hunters | tt14205554 | |
| International Feature Film | Melhor Filme Internacional | Sentimental Value (Norway) | tt27714581 | |
| Documentary Feature Film | Melhor Documentário | Mr. Nobody Against Putin | tt34965515 | |
| Animated Short Film | Melhor Curta de Animação | The Girl Who Cried Pearls | tt36956820 | |
| Documentary Short Film | Melhor Documentário em Curta-Metragem | All the Empty Rooms | tt37798645 | |
| **Live Action Short Film (tie)** | Melhor Curta em Live Action | **The Singers** | tt33508491 | |
| **Live Action Short Film (tie)** | Melhor Curta em Live Action | **Two People Exchanging Saliva** | tt33365259 | |

## Errors in `awards.json` to fix before the rehearsal

Compared with the Academy's [nominations release](https://press-files.oscars.org/sites/default/files/2026-01/98th_oscars_nominations_announced.pdf). The file was not changed.

- **Original Score, wrong names:** *Bugonia* credits Ed Guiney instead of Jerskin Fendrix (the id is right). *One Battle After Another* credits Cassandra Kulukundis instead of Jonny Greenwood (name and id are wrong).
- **Original Score, *Sinners*:** its `id` is Ludwig Göransson's (nm3234869), not the film's (tt31193180), and the id beside his name is Francine Maisler's.
- **Original Song, "Train Dreams":** the film detail carries Clint Bentley's person id.
- **Broken accents** in seven names and titles, such as "FÃ©lix de Givry".
- **Mixed languages:** *The Secret Agent* and *Butterfly* appear as "O Agente Secreto" and "Papillon".

## Not verified

- **Brazilian titles and posters on TMDB for these 50 films.** With a key, call `/3/movie/{id}?language=pt-BR&append_to_response=translations,images` for each. Check that `translations` really has a Brazilian entry, because the title may fall back to another language.
- **Whether TMDB will accept the app as non-commercial**, and how long a key takes.
- **What time** the 2027 nominees are announced.
- TMDB's site [asks AI agents to stay out](https://www.themoviedb.org/robots.txt), so no film page was opened there. The two terms pages were read before I saw that file.
