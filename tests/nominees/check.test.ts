import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { check } from '../../load/check.ts';
import type { EditionFile } from '../../load/edition-file.ts';
import type { NomineeList } from '../../src/app/nominees/nominee-list.ts';

/** The real 2026 file with one thing changed. */
function edition(change: (file: EditionFile) => void = () => {}): EditionFile {
  const file: EditionFile = JSON.parse(readFileSync('editions/2026.json', 'utf8'));
  change(file);
  return file;
}
const category = (file: EditionFile, id: string) => file.categories.find((each) => each.id === id)!;
const nominee = (file: EditionFile, id: string) => file.categories.flatMap(({ nominees }) => nominees).find((each) => each.id === id)!;
const film = (file: EditionFile, id: string) => file.films.find((each) => each.id === id)!;

describe('the load stops at', () => {
  it('nothing in the 2026 file', () => {
    expect(check(edition()).stops).toEqual([]);
  });

  it('a missing Category', () => {
    const file = edition((file) => file.categories.splice(8, 1));
    expect(check(file).stops).toEqual(['The Category "casting" is missing']);
  });

  it('a repeated Category', () => {
    const file = edition((file) => file.categories.push({ ...category(file, 'sound'), nominees: [] }));
    expect(check(file).stops).toEqual(['The Category "sound" is there twice']);
  });

  it('a Category it does not know', () => {
    const file = edition((file) => file.categories.push({ ...category(file, 'sound'), id: 'sounds', nominees: [] }));
    expect(check(file).stops).toEqual(['"sounds" is not one of the 24 Categories']);
  });

  it('a person nominated twice for the same Film in one Category', () => {
    const file = edition((file) => category(file, 'supporting-actor').nominees.push({ ...nominee(file, 'supporting-actor-sean-penn'), id: 'supporting-actor-penn' }));
    expect(check(file).stops).toEqual(['"supporting-actor-penn" and "supporting-actor-sean-penn" are the same Nominee']);
  });

  it('a Film nominated twice in one Category, even when the Credits differ', () => {
    const file = edition((file) => category(file, 'sound').nominees.push({ id: 'sound-f1-again', film: 'f1', credits: [] }));
    expect(check(file).stops).toEqual(['"sound-f1-again" and "sound-f1" are the same Nominee']);
  });

  it('a person nominated twice, even when the name is typed in another way', () => {
    const file = edition((file) => {
      const { film, credits } = nominee(file, 'supporting-actor-sean-penn');
      category(file, 'supporting-actor').nominees.push({ id: 'supporting-actor-penn', film, credits: [{ ...credits[0], name: 'Sean  Penn' }] });
    });
    expect(check(file).stops).toEqual(['"supporting-actor-penn" and "supporting-actor-sean-penn" are the same Nominee']);
  });

  it('one Film typed in twice', () => {
    const file = edition((file) => {
      file.films.push({ ...film(file, 'f1'), id: 'f1-the-movie' });
      category(file, 'sound').nominees.push({ id: 'sound-f1-the-movie', film: 'f1-the-movie', credits: [] });
    });
    expect(check(file).stops).toEqual(['Two Films have the IMDb id "tt16311594"']);
  });

  it('a song nominated twice', () => {
    const file = edition((file) => category(file, 'original-song').nominees.push({ ...nominee(file, 'original-song-golden'), id: 'original-song-golden-2' }));
    expect(check(file).stops).toEqual(['"original-song-golden-2" and "original-song-golden" are the same Nominee']);
  });

  it('an id used twice', () => {
    const file = edition((file) => {
      nominee(file, 'sound-f1').id = 'sound-sinners';
      film(file, 'arco').id = 'elio';
      nominee(file, 'animated-feature-arco').film = 'the-singers';
    });
    expect(check(file).stops).toEqual(['The Nominee id "sound-sinners" is used twice', 'The Film id "elio" is used twice']);
  });

  it('a Nominee whose Film is not in the file', () => {
    const file = edition((file) => (nominee(file, 'sound-f1').film = 'f2'));
    expect(check(file).stops).toEqual(['"sound-f1" points to the Film "f2", which is not in the file']);
  });

  // The first two are in the old site's awards.json.
  it.each(['TimothÃ©e Chalamet', 'Little AmÃ©lie', 'Ludwig G\uFFFDransson', 'Chloe\u0301 Zhao', 'Butcherâ€™s Stain', 'Tráº§n Anh Hùng', 'È™tefan'])(
    'broken accents, as in "%s"',
    (name) => {
      const file = edition((file) => (nominee(file, 'leading-actor-ethan-hawke').credits[0].name = name));
      expect(check(file).stops).toEqual([`Broken accents in "leading-actor-ethan-hawke": ${name}`]);
    },
  );

  it('broken accents in a title', () => {
    const file = edition((file) => (film(file, 'sinners').title['pt-BR'] = 'CoraÃ§Ã£o de Lutador'));
    expect(check(file).stops).toEqual(['Broken accents in "sinners": CoraÃ§Ã£o de Lutador']);
  });

  it.each(['Butcher’s Stain', 'São Paulo', 'Trần Anh Hùng', 'CORAÇÃO', 'Renée’s “Café”…'])('nothing in "%s", which is right', (name) => {
    const file = edition((file) => (nominee(file, 'leading-actor-ethan-hawke').credits[0].name = name));
    expect(check(file).stops).toEqual([]);
  });

  it("a person's IMDb id where a Film's belongs", () => {
    const file = edition((file) => (film(file, 'sinners').imdb = 'nm3234869'));
    expect(check(file).stops).toEqual(['"sinners" has "nm3234869" where the IMDb id of a Film belongs']);
  });

  it("a Film's IMDb id where a person's belongs", () => {
    const file = edition((file) => (nominee(file, 'leading-actor-ethan-hawke').credits[0].imdb = 'tt32536315'));
    expect(check(file).stops).toEqual(['"leading-actor-ethan-hawke" has "tt32536315" where the IMDb id of a person belongs']);
  });

  it('a whole address where a YouTube id belongs', () => {
    const file = edition((file) => (nominee(file, 'original-song-golden').song!.youtube = 'https://youtu.be/yebNIHKAC4A'));
    expect(check(file).stops).toEqual(['"original-song-golden" has "https://youtu.be/yebNIHKAC4A" where the id of a YouTube video belongs']);
  });

  it.each<[string, (file: any) => void, string]>([
    ['a Category without its Brazilian name', (file) => delete file.categories[0].name['pt-BR'], '"best-picture": "name" needs a text in both languages'],
    ['an empty title', (file) => (film(file, 'arco').title['en-US'] = ' '), '"arco": "title" needs a text in English'],
    ['a Nominee without Credits typed in', (file) => delete file.categories[0].nominees[0].credits, '"best-picture-bugonia": "credits" needs a list'],
    ['a Credit without a name', (file) => delete file.categories[0].nominees[0].credits[0].name, '"best-picture-bugonia": a Credit needs a name'],
    ['a role the app does not know', (file) => (file.categories[0].nominees[0].credits[0].roles = ['producer']), '"best-picture-bugonia": "producer" is not a role'],
    ['a person nominated without a name', (file) => (nominee(file, 'directing-ryan-coogler').credits = []), '"directing-ryan-coogler" needs the person who was nominated'],
    ['a song without a title', (file) => delete file.categories[17].nominees[0].song, '"original-song-dear-me" needs the title of the song'],
    [
      'a country in one language',
      (file) => delete file.categories[19].nominees[0].country['pt-BR'],
      '"international-feature-the-secret-agent": "country" needs a text in both languages',
    ],
    ['a color that is not a color', (file) => (film(file, 'arco').colors = ['red', '#0a2a45']), '"arco": "colors" needs two colors, such as "#0a2a45"'],
    ['a misspelled field', (file) => (file.films[0].imbd = 'tt1234567'), '"a-friend-of-dorothy" has "imbd", which is not a field'],
    ['a Nominee without an id', (file) => delete file.categories[14].nominees[0].id, '"undefined" is not an id: use small letters, numbers and "-"'],
    ['an id with spaces', (file) => (film(file, 'elio').id = 'Elio 2'), '"Elio 2" is not an id: use small letters, numbers and "-"'],
  ])('%s', (_, change, stop) => {
    expect(check(edition(change)).stops).toContain(stop);
  });
});

describe('the load accepts', () => {
  it('two people from the same Film in one Category', () => {
    const file = edition();
    expect(nominee(file, 'supporting-actor-sean-penn').film).toBe(nominee(file, 'supporting-actor-benicio-del-toro').film);
    expect(check(file).stops).toEqual([]);
  });

  it('one person nominated for two Films in one Category', () => {
    const file = edition((file) =>
      category(file, 'supporting-actor').nominees.push({ ...nominee(file, 'supporting-actor-sean-penn'), id: 'supporting-actor-sean-penn-2', film: 'weapons' }),
    );
    expect(check(file).stops).toEqual([]);
  });

  it('two songs from the same Film', () => {
    const file = edition((file) =>
      category(file, 'original-song').nominees.push({ id: 'original-song-takedown', film: 'kpop-demon-hunters', song: { title: 'Takedown' }, credits: [] }),
    );
    expect(check(file).stops).toEqual([]);
  });
});

describe('once a list is published', () => {
  const published = edition() as NomineeList;
  const without = (id: string) => (file: EditionFile) => {
    for (const each of file.categories) each.nominees = each.nominees.filter((nominee) => nominee.id !== id);
  };

  it('the same file can be loaded again', () => {
    expect(check(edition(), published).stops).toEqual([]);
  });

  it('a Nominee cannot vanish without a reason', () => {
    expect(check(edition(without('casting-hamnet')), published).stops).toEqual([
      '"casting-hamnet" was published and is not in the file: mark it as withdrawn, or say why under "removed"',
    ]);
  });

  it('a Nominee can go away with a reason', () => {
    const file = edition(without('casting-hamnet'));
    file.removed = [{ id: 'casting-hamnet', reason: 'Never nominated: our mistake' }];
    expect(check(file, published).stops).toEqual([]);
  });

  it('a Withdrawn Nominee stays in the file', () => {
    const file = edition((file) => (nominee(file, 'casting-hamnet').withdrawn = true));
    expect(check(file, published).stops).toEqual([]);
  });

  it('a Nominee cannot be in the list and removed', () => {
    const file = edition((file) => (file.removed = [{ id: 'casting-hamnet', reason: 'Our mistake' }]));
    expect(check(file, published).stops).toEqual(['"casting-hamnet" is in the list and under "removed"']);
  });

  it('names and titles can be corrected', () => {
    const file = edition((file) => {
      film(file, 'hamnet').title['pt-BR'] = 'Hamnet';
      nominee(file, 'directing-chloe-zhao').credits[0].name = 'Chloe Zhao';
    });
    expect(check(file, published).stops).toEqual([]);
  });

  // People's picks point to the id, so they would silently become picks for someone else.
  it('an id cannot be given to another Nominee', () => {
    const file = edition((file) => {
      nominee(file, 'casting-hamnet').film = 'weapons';
      nominee(file, 'sound-f1').id = 'sound-was-f1';
      category(file, 'casting').nominees.push({ id: 'sound-f1', film: 'f1', credits: [] });
    });
    expect(check(file, published).stops).toEqual([
      '"casting-hamnet" was published for another Film or Category: give the new one its own id',
      '"sound-f1" was published for another Film or Category: give the new one its own id',
    ]);
  });
});

describe('the load only warns about', () => {
  const warningsAfter = (change: (file: EditionFile) => void) => {
    const known = check(edition()).warnings;
    const { stops, warnings } = check(edition(change));
    expect(stops).toEqual([]);
    return warnings.filter((warning) => !known.includes(warning));
  };

  it('Brazilian titles to confirm', () => {
    expect(warningsAfter((file) => delete film(file, 'sinners').title['pt-BR'])).toEqual(['Brazilian title to confirm: "sinners"']);
  });

  it('an unusual number of Nominees', () => {
    expect(warningsAfter((file) => category(file, 'casting').nominees.pop())).toEqual(['"casting" has 4 Nominees, and usually has 5']);
    expect(warningsAfter((file) => category(file, 'best-picture').nominees.pop())).toEqual(['"best-picture" has 9 Nominees, and usually has 10']);
  });

  it('missing links', () => {
    const warnings = warningsAfter((file) => {
      delete film(file, 'sinners').imdb;
      delete nominee(file, 'casting-hamnet').credits[0].imdb;
      delete nominee(file, 'original-song-golden').song!.youtube;
    });
    expect(warnings).toEqual(['No IMDb id: "sinners"', 'No IMDb id: Nina Gold, in "casting-hamnet"', 'No YouTube video: "original-song-golden"']);
  });

  it('roles to confirm', () => {
    expect(warningsAfter((file) => (nominee(file, 'animated-feature-arco').credits[1].roles = []))).toEqual(['Role to confirm: Félix de Givry, in "animated-feature-arco"']);
  });

  // This is how the old site's file had Jerskin Fendrix as Ed Guiney, and Ludwig Göransson with the id of Francine Maisler.
  it('one person with two IMDb ids, and two people with one', () => {
    const warnings = warningsAfter((file) => {
      nominee(file, 'original-score-bugonia').credits[0].name = 'Ed Guiney';
      nominee(file, 'casting-sinners').credits[0].imdb = 'nm3234869';
    });
    expect(warnings).toEqual(['Ed Guiney has two IMDb ids: nm0347384 and nm14930772', 'nm3234869 is the IMDb id of two people: Francine Maisler and Ludwig Göransson']);
  });

  it('two Films of one color in the same Category', () => {
    expect(warningsAfter((file) => (film(file, 'elio').colors = film(file, 'arco').colors))).toEqual(['"arco" and "elio" have the same color in "animated-feature"']);
  });

  it('a country to fill in', () => {
    expect(warningsAfter((file) => delete nominee(file, 'international-feature-sirat').country)).toEqual(['No country: "international-feature-sirat"']);
  });

  // A corrected name looks the same as another person, so someone has to look.
  it('a published id that now has another person or song', () => {
    const file = edition((file) => {
      const [penn, delToro] = [nominee(file, 'supporting-actor-sean-penn'), nominee(file, 'supporting-actor-benicio-del-toro')];
      [penn.credits, delToro.credits] = [delToro.credits, penn.credits];
      nominee(file, 'original-song-golden').song!.title = 'Takedown';
    });
    const { stops, warnings } = check(file, edition() as NomineeList);
    expect(stops).toEqual([]);
    expect(warnings).toContain('"supporting-actor-sean-penn" was published as Sean Penn and is now Benicio Del Toro');
    expect(warnings).toContain('"supporting-actor-benicio-del-toro" was published as Benicio Del Toro and is now Sean Penn');
    expect(warnings).toContain('"original-song-golden" was published as Golden and is now Takedown');
  });

  it('a Film that changes color after being published', () => {
    const file = edition((file) => (film(file, 'weapons').colors = ['#34424f', '#e0eaf2']));
    expect(check(file, edition() as NomineeList).warnings).toContain('"weapons" changes color, and people have already seen it');
  });

  it('a Film that nobody was nominated for', () => {
    expect(warningsAfter((file) => file.films.push({ ...film(file, 'arco'), id: 'wicked', imdb: 'tt1262426' }))).toEqual(['No Nominee for the Film "wicked"']);
  });
});

describe('the 2026 file', () => {
  it('has 24 Categories, 125 Nominees and 50 Films', () => {
    const { categories, films } = edition();
    expect([categories.length, categories.flatMap(({ nominees }) => nominees).length, films.length]).toEqual([24, 125, 50]);
  });
});
