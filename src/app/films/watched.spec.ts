import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import portuguese from '../../../public/i18n/pt-BR.json';
import edition from '../../../editions/2026.json';
import { Backend } from '../backend/backend';
import { emptyBallot } from '../ballot/ballot';
import { BallotStore } from '../ballot/ballot-store';
import { CategoryPage } from '../ballot/category-page';
import { LanguageService } from '../language/language-service';
import { Session, SessionState } from '../session/session';
import { Films } from './films';
import { WatchedStore } from './watched-store';

/** As the load saves it: without a Brazilian title, the Academy's. */
const list = { ...edition, films: edition.films.map((film) => ({ ...film, title: { 'pt-BR': film.title['en-US'], ...film.title } })) };
const YESTERDAY = new Date(Date.now() - 24 * 60 * 60 * 1000);

/** Stands in for the database, after the Lock. `answer` decides what happens to each mark. */
class FakeDatabase {
  received: [film: string, watched: boolean][] = [];
  answer: () => Promise<void> = async () => {};
  constructor(readonly watched: Record<string, string[]>) {}

  open = async () => this;
  readCeremony = async () => YESTERDAY;
  readNominees = async () => list;
  readImages = async () => null;
  readBallot = async () => emptyBallot();
  readWatched = async (_: string, person: string) => this.watched[person] ?? [];
  saveWatched = async (_: string, __: string, film: string, watched: boolean) => {
    this.received.push([film, watched]);
    await this.answer();
  };
}

async function open(...watched: string[]) {
  const database = new FakeDatabase({ ana: watched });
  const state = signal<SessionState>({ kind: 'joined', id: 'ana', displayName: 'Ana', photoUrl: null, approval: 'pending', role: null });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideTranslateService(),
      { provide: Backend, useValue: database },
      { provide: Session, useValue: { state } },
      { provide: LanguageService, useValue: { current: signal('pt-BR') } },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('pt-BR', portuguese);
  translate.use('pt-BR');
  const [ballot, store] = [TestBed.inject(BallotStore), TestBed.inject(WatchedStore)];
  const settle = () => vi.waitFor(() => expect([ballot.status(), store.status()]).toEqual(['open', 'open']));
  TestBed.tick();
  await settle();
  return { database, state, store, settle };
}

// The test browser has no canvas, and says so every time.
beforeEach(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));

describe('marking a Film', () => {
  it('shows it at once, and keeps it while there is no connection to send it', async () => {
    const { store, database } = await open();
    database.answer = () => new Promise(() => {});
    store.mark('sinners', true);
    store.mark('f1', true);
    store.mark('sinners', false);
    await vi.waitFor(() => expect(database.received.length).toBe(3));
    expect([...store.films()]).toEqual(['f1']);
  });

  it('goes back when the database refuses, and says so', async () => {
    const { store, database } = await open('f1');
    database.answer = () => Promise.reject(Object.assign(new Error('no'), { code: 'permission-denied' }));
    await store.mark('sinners', true);
    await store.mark('f1', false);
    expect([...store.films()]).toEqual(['f1']);
    expect(document.body.textContent).toContain('A marcação não foi salva.');
  });

  it('never mixes the marks of two people on one phone', async () => {
    const { store, state, database, settle } = await open();
    database.watched['bia'] = ['f1'];
    let refuse = () => {};
    database.answer = () => new Promise((_, reject) => (refuse = () => reject(new Error('no'))));
    const marking = store.mark('sinners', true);
    await vi.waitFor(() => expect(database.received.length).toBe(1));
    state.set({ kind: 'joined', id: 'bia', displayName: 'Bia', photoUrl: null, approval: 'pending', role: null });
    TestBed.tick();
    await settle();
    refuse();
    await marking;
    expect([...store.films()]).toEqual(['f1']);
  });
});

describe('the Films', () => {
  async function openFilms(...watched: string[]) {
    const opened = await open(...watched);
    const fixture = TestBed.createComponent(Films);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const film = (title: string) => page.querySelector<HTMLButtonElement>(`button[aria-label="Visto: ${title}"]`)!;
    const isWatched = (title: string) => film(title).getAttribute('aria-pressed') === 'true';
    return { ...opened, page, film, isWatched, settle: () => fixture.whenStable() };
  }

  it('are all there, with the ones the person has watched', async () => {
    const { page, isWatched } = await openFilms('sinners', 'f1');
    expect(page.querySelectorAll('li').length).toBe(50);
    expect(page.querySelector('h1')!.textContent).toContain('2/50');
    expect(isWatched('Pecadores')).toBe(true);
    expect(isWatched('O Agente Secreto')).toBe(false);
  });

  it('start with the ones that have the most Nominees, wherever the marks are', async () => {
    const { page } = await openFilms('hamnet');
    const titles = [...page.querySelectorAll('li p')].map(({ textContent }) => textContent);
    expect(titles.slice(0, 3)).toEqual(['Pecadores', 'Uma Batalha Após a Outra', 'Frankenstein']);
  });

  it('are marked with a tap, and unmarked with another, also after the Lock', async () => {
    const { page, film, isWatched, settle, database } = await openFilms();
    film('Pecadores').click();
    await settle();
    expect(isWatched('Pecadores')).toBe(true);
    expect(page.querySelector('h1')!.textContent).toContain('1/50');
    film('Pecadores').click();
    await settle();
    expect(isWatched('Pecadores')).toBe(false);
    expect(database.received).toEqual([
      ['sinners', true],
      ['sinners', false],
    ]);
  });
});

describe('a Category', () => {
  async function openCategory(id: string, ...watched: string[]) {
    await open(...watched);
    const fixture = TestBed.createComponent(CategoryPage);
    fixture.componentRef.setInput(
      'category',
      TestBed.inject(BallotStore)
        .categories()
        .find((category) => category.id === id)!,
    );
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const marks = (title: string) => [...page.querySelectorAll<HTMLButtonElement>(`button[aria-label="Visto: ${title}"]`)];
    const pressed = (title: string) => marks(title).map((mark) => mark.getAttribute('aria-pressed'));
    return { page, marks, pressed, settle: () => fixture.whenStable() };
  }

  it('says how many of its Films the person has watched', async () => {
    const { page } = await openCategory('sound', 'f1', 'sinners', 'hamnet');
    expect(page.querySelector('header')!.textContent).toContain('Você viu 2 de 5 filmes');
  });

  // Two of the five actors are in the same Film.
  it('counts a Film once, and marks it in every place, also after the Lock', async () => {
    const { page, marks, pressed, settle } = await openCategory('supporting-actor');
    expect(page.querySelector('header')!.textContent).toContain('Você viu 0 de 4 filmes');
    marks('Uma Batalha Após a Outra')[0].click();
    await settle();
    expect(pressed('Uma Batalha Após a Outra')).toEqual(['true', 'true']);
    expect(pressed('Pecadores')).toEqual(['false']);
    expect(page.querySelector('header')!.textContent).toContain('Você viu 1 de 4 filmes');
  });
});
