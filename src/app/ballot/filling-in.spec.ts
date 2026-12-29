import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import portuguese from '../../../public/i18n/pt-BR.json';
import edition from '../../../editions/2026.json';
import { routes } from '../app.routes';
import { Backend } from '../backend/backend';
import { LanguageService } from '../language/language-service';
import type { Images } from '../posters/images';
import { Session, SessionState } from '../session/session';
import { type Ballot, type Change, emptyBallot, withChange } from './ballot';
import { BallotStore } from './ballot-store';
import { BallotWall } from './ballot-wall';
import { CategoryPage } from './category-page';

/** As the load saves it: without a Brazilian title, the Academy's. */
const list = { ...edition, films: edition.films.map((film) => ({ ...film, title: { 'pt-BR': film.title['en-US'], ...film.title } })) };
const TOMORROW = () => new Date(Date.now() + 26 * 60 * 60 * 1000);
const YESTERDAY = () => new Date(Date.now() - 24 * 60 * 60 * 1000);

/** Stands in for the database: `answer` decides what happens to each change. */
class FakeDatabase {
  ballots: Record<string, Ballot> = {};
  received: Change[] = [];
  filled: Record<string, number> = {};
  answer: () => Promise<void> = async () => {};
  constructor(public ceremony: Date | null) {}

  open = async () => this;
  readCeremony = async () => this.ceremony;
  readNominees = async () => list;
  images: () => Promise<Images | null> = async () => null;
  readImages = () => this.images();
  readBallot = async (_: string, person: string) => this.ballots[person] ?? emptyBallot();
  savePick = async (_: string, person: string, change: Change, countFilled: (ballot: Ballot) => number) => {
    this.received.push(change);
    await this.answer();
    this.ballots[person] = withChange(this.ballots[person] ?? emptyBallot(), change);
    this.filled[person] = countFilled(this.ballots[person]);
  };
}

async function open(ceremony: Date | null, ballot?: Ballot, images?: FakeDatabase['images']) {
  const database = new FakeDatabase(ceremony);
  if (images) database.images = images;
  if (ballot) database.ballots['ana'] = ballot;
  const state = signal<SessionState>({ kind: 'joined', id: 'ana', displayName: 'Ana', photoUrl: null, approval: 'pending', role: null });
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideTranslateService(),
      { provide: Backend, useValue: database },
      { provide: Session, useValue: { state, start: () => {} } },
      { provide: LanguageService, useValue: { current: signal('pt-BR') } },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('pt-BR', portuguese);
  translate.use('pt-BR');
  const store = TestBed.inject(BallotStore);
  const settle = () => vi.waitFor(() => expect(store.status()).toBe('open'));
  TestBed.tick();
  await settle();
  return { database, state, store, settle };
}

async function openSound(ceremony: Date | null, ballot?: Ballot) {
  const { store, database } = await open(ceremony, ballot);
  const fixture = TestBed.createComponent(CategoryPage);
  fixture.componentRef.setInput(
    'category',
    store.categories().find(({ id }) => id === 'sound')!,
  );
  await fixture.whenStable();
  const page: HTMLElement = fixture.nativeElement;
  const button = (name: string) => [...page.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name)!;
  const isOn = (name: string) => button(name).getAttribute('aria-pressed') === 'true';
  return { store, database, page, button, isOn, settle: () => fixture.whenStable() };
}

const F1: Change = { category: 'sound', pick: 'prediction', nominee: 'sound-f1' };
const SIRAT: Change = { category: 'sound', pick: 'prediction', nominee: 'sound-sirat' };

// The test browser has no canvas, and says so every time.
beforeEach(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));

describe('saving a pick', () => {
  it('shows it before the database answers, and keeps it afterwards', async () => {
    const { store, database } = await open(TOMORROW());
    let accept = () => {};
    database.answer = () => new Promise((resolve) => (accept = resolve));
    const saving = store.change(F1);
    expect(store.pickIn('sound', 'prediction')?.id).toBe('sound-f1');
    await vi.waitFor(() => expect(database.received).toEqual([F1]));
    accept();
    await saving;
    expect(store.pickIn('sound', 'prediction')?.id).toBe('sound-f1');
    expect(store.problem()).toBeNull();
  });

  it('goes back to the last saved pick when there is no connection, and says so', async () => {
    const { store, database } = await open(TOMORROW());
    await store.change(F1);
    database.answer = () => Promise.reject(new Error('offline'));
    await store.change(SIRAT);
    expect(store.pickIn('sound', 'prediction')?.id).toBe('sound-f1');
    expect(store.problem()).toBe('failed');
    database.answer = async () => {};
    await store.change(SIRAT);
    expect(store.problem()).toBeNull();
  });

  it('says that picks are closed when the database refuses', async () => {
    const { store, database } = await open(TOMORROW());
    database.answer = () => Promise.reject(Object.assign(new Error('no'), { code: 'permission-denied' }));
    await store.change(F1);
    expect(store.problem()).toBe('locked');
    expect(store.pickIn('sound', 'prediction')).toBeNull();
  });

  it('saves quick taps one at a time, in order', async () => {
    const { store, database } = await open(TOMORROW());
    const answers: (() => void)[] = [];
    database.answer = () => new Promise((resolve) => answers.push(resolve));
    const both = Promise.all([store.change(F1), store.change(SIRAT)]);
    await vi.waitFor(() => expect(answers.length).toBe(1));
    expect(database.received).toEqual([F1]);
    answers[0]();
    await vi.waitFor(() => expect(answers.length).toBe(2));
    answers[1]();
    await both;
    expect(database.ballots['ana'].predictions).toEqual({ sound: 'sound-sirat' });
    expect(store.pickIn('sound', 'prediction')?.id).toBe('sound-sirat');
  });

  it('also saves how many Categories have both picks, even when another phone made one of them', async () => {
    const { store, database } = await open(TOMORROW());
    await store.change(F1);
    expect(database.filled['ana']).toBe(0);
    database.ballots['ana'] = withChange(database.ballots['ana'], { category: 'casting', pick: 'prediction', nominee: 'casting-hamnet' });
    database.ballots['ana'] = withChange(database.ballots['ana'], { category: 'casting', pick: 'favorite', nominee: 'casting-hamnet' });
    await store.change({ category: 'sound', pick: 'favorite', nominee: 'sound-sirat' });
    expect(database.filled['ana']).toBe(2);
    await store.change({ category: 'sound', pick: 'favorite', nominee: null });
    expect(database.filled['ana']).toBe(1);
  });

  it('never mixes the Ballots of two people on one phone', async () => {
    const { store, state, database, settle } = await open(TOMORROW());
    let accept = () => {};
    database.answer = () => new Promise((resolve) => (accept = resolve));
    const saving = store.change(F1);
    await vi.waitFor(() => expect(database.received.length).toBe(1));
    state.set({ kind: 'joined', id: 'bia', displayName: 'Bia', photoUrl: null, approval: 'pending', role: null });
    TestBed.tick();
    await settle();
    accept();
    await saving;
    expect(store.pickIn('sound', 'prediction')).toBeNull();
    expect(database.ballots['ana'].predictions).toEqual({ sound: 'sound-f1' });
  });
});

describe('a Category', () => {
  it('takes a Prediction and a Favorite, and takes one back on the second tap', async () => {
    const { button, isOn, settle, page } = await openSound(TOMORROW());
    button('Vai ganhar: F1: O Filme').click();
    button('Torcida: F1: O Filme').click();
    await settle();
    expect(isOn('Vai ganhar: F1: O Filme')).toBe(true);
    expect(isOn('Torcida: F1: O Filme')).toBe(true);
    button('Torcida: F1: O Filme').click();
    await settle();
    expect(isOn('Torcida: F1: O Filme')).toBe(false);
    expect(page.querySelector('.mine')!.textContent).toContain('Sem escolha');
  });

  it('shows the last saved pick again when the new one is not saved, and says so', async () => {
    const { button, isOn, settle, page, database } = await openSound(TOMORROW(), { predictions: { sound: 'sound-f1' }, favorites: {} });
    database.answer = () => Promise.reject(new Error('offline'));
    button('Vai ganhar: Sirât').click();
    await vi.waitFor(() => expect(page.textContent).toContain('Essa escolha não foi salva'));
    await settle();
    expect(isOn('Vai ganhar: Sirât')).toBe(false);
    expect(isOn('Vai ganhar: F1: O Filme')).toBe(true);
    button('Vai ganhar: F1: O Filme').click();
    await settle();
    expect(isOn('Vai ganhar: F1: O Filme')).toBe(true);
  });

  it('cannot be changed after the Lock, and still shows the picks', async () => {
    const { button, isOn, page, store, database } = await openSound(YESTERDAY(), { predictions: { sound: 'sound-f1' }, favorites: {} });
    expect(isOn('Vai ganhar: F1: O Filme')).toBe(true);
    expect([...page.querySelectorAll('button')].every(({ disabled }) => disabled)).toBe(true);
    expect(page.textContent).toContain('Palpites fechados');
    await store.change(SIRAT);
    expect(database.received).toEqual([]);
    expect(button('Vai ganhar: F1: O Filme').disabled).toBe(true);
  });

  it('cannot be changed before the Ceremony has a date', async () => {
    const { button } = await openSound(null);
    expect(button('Vai ganhar: F1: O Filme').disabled).toBe(true);
  });
});

describe('the links of a Nominee', () => {
  async function openAddress(address: string) {
    await open(TOMORROW());
    // As the app does when it starts, to notice when the browser goes back.
    TestBed.inject(Router).setUpLocationChangeListener();
    const harness = await RouterTestingHarness.create(address);
    const page = harness.fixture.nativeElement as HTMLElement;
    const press = async (name: string) => {
      page.querySelector<HTMLElement>(`[aria-label="${name}"]`)!.click();
      await harness.fixture.whenStable();
    };
    return { page, press, title: () => page.querySelector('h1')!.textContent };
  }

  it('open from its IMDb button, and lead back to the Category', async () => {
    const { page, press, title } = await openAddress('/category/sound');
    expect(page.querySelector('[aria-label="IMDb: F1: O Filme"]')!.textContent!.trim()).toBe('IMDb');
    await press('IMDb: F1: O Filme');
    expect(title()).toBe('F1: O Filme');
    const links = [...page.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')];
    expect(links[0].href).toBe('https://www.imdb.com/title/tt16311594/');
    expect(links[0].textContent).toContain('Filme');
    expect(links[1].textContent).toContain('Gareth John');
    expect(links[1].textContent).toContain('Som');
    await press('Voltar para Som');
    // The browser goes back on its own time.
    await vi.waitFor(() => expect(title()).toBe('Som'));
  });

  it('lead back to the Category also when nothing was open before', async () => {
    const { press, title } = await openAddress('/category/sound/sound-f1');
    expect(title()).toBe('F1: O Filme');
    await press('Voltar para Som');
    expect(title()).toBe('Som');
  });

  it('show the Category when there is no such Nominee', async () => {
    const { title } = await openAddress('/category/sound/nobody');
    expect(title()).toBe('Som');
  });
});

describe('the wall', () => {
  async function openWall(ceremony: Date, ballot?: Ballot, images?: FakeDatabase['images']) {
    const { store } = await open(ceremony, ballot, images);
    const fixture = TestBed.createComponent(BallotWall);
    fixture.componentRef.setInput('displayName', 'Ana');
    fixture.componentRef.setInput('photoUrl', null);
    fixture.componentRef.setInput('isApproved', false);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const button = (text: string) => [...page.querySelectorAll('button')].find((one) => one.textContent!.includes(text));
    return { store, page, button, settle: () => fixture.whenStable(), tiles: () => page.querySelectorAll('li').length };
  }

  it('has the 24 Categories, the time left and how many are missing', async () => {
    const { page, tiles } = await openWall(TOMORROW(), { predictions: { sound: 'sound-f1' }, favorites: { sound: 'sound-f1' } });
    expect(tiles()).toBe(24);
    expect(page.textContent).toContain('1 dia');
    expect(page.textContent).toContain('Ver só as 23 que faltam');
  });

  const F1_FOR_SOUND = { predictions: { sound: 'sound-f1' }, favorites: {} };
  it('shows the images, and says where they come from', async () => {
    const { page } = await openWall(TOMORROW(), F1_FOR_SOUND, async () => ({ films: { f1: '/f1.jpg' }, nominees: {} }));
    expect(page.querySelector<HTMLImageElement>('li img')!.src).toContain('/f1.jpg');
    expect(page.textContent).toContain('TMDB');
    expect(page.querySelector('img[alt="TMDB"]')).not.toBeNull();
  });

  it('opens with Text Posters when the images cannot be read', async () => {
    const { page, tiles } = await openWall(TOMORROW(), F1_FOR_SOUND, () => Promise.reject(new Error('expired')));
    expect(tiles()).toBe(24);
    expect(page.querySelector('li img')).toBeNull();
    expect(page.querySelector('svg[aria-label="F1: O Filme"]')).not.toBeNull();
    expect(page.textContent).not.toContain('TMDB');
    expect(page.querySelector('img[alt="TMDB"]')).toBeNull();
  });

  it('says that picks are closed after the Lock, and no longer asks for more', async () => {
    const { page, tiles } = await openWall(YESTERDAY());
    expect(page.textContent).toContain('Palpites fechados');
    expect(page.querySelector('button')).toBeNull();
    expect(tiles()).toBe(24);
  });

  it('can show only the ones where the two picks differ, also after the Lock', async () => {
    const { page, button, tiles, settle } = await openWall(YESTERDAY(), {
      predictions: { sound: 'sound-f1', casting: 'casting-sinners', directing: 'directing-ryan-coogler' },
      favorites: { sound: 'sound-sirat', casting: 'casting-sinners' },
    });
    button('Ver só a 1 em que torço por outro')!.click();
    await settle();
    expect(tiles()).toBe(1);
    expect(page.querySelector('li h2')!.textContent).toBe('Som');
    button('Ver só a 1 em que torço por outro')!.click();
    await settle();
    expect(tiles()).toBe(24);
  });

  it('shows either the ones that are missing or the ones that differ', async () => {
    const { button, tiles, settle } = await openWall(TOMORROW(), { predictions: { sound: 'sound-f1' }, favorites: { sound: 'sound-sirat' } });
    const isOn = (text: string) => button(text)!.getAttribute('aria-pressed') === 'true';
    button('que faltam')!.click();
    await settle();
    expect(tiles()).toBe(23);
    button('em que torço por outro')!.click();
    await settle();
    expect(tiles()).toBe(1);
    expect(isOn('que faltam')).toBe(false);
    expect(isOn('em que torço por outro')).toBe(true);
  });

  it('does not offer the ones that differ when there is none', async () => {
    const { button } = await openWall(TOMORROW(), { predictions: { sound: 'sound-f1' }, favorites: { sound: 'sound-f1', casting: 'casting-sinners' } });
    expect(button('em que torço por outro')).toBeUndefined();
  });

  it('can show only the ones that are missing, and everything again when none is', async () => {
    const { store, page, tiles, settle } = await openWall(TOMORROW());
    const last = 'sound';
    for (const { id, nominees } of store.categories()) {
      if (id === last) continue;
      await store.change({ category: id, pick: 'prediction', nominee: nominees[0].id });
      await store.change({ category: id, pick: 'favorite', nominee: nominees[1].id });
    }
    await settle();
    page.querySelector('button')!.click();
    await settle();
    expect(tiles()).toBe(1);
    expect(page.textContent).toContain('Ver só a 1 que falta');
    await store.change({ category: last, pick: 'prediction', nominee: 'sound-f1' });
    await store.change({ category: last, pick: 'favorite', nominee: 'sound-f1' });
    await settle();
    expect(tiles()).toBe(24);
    expect(page.textContent).toContain('Todas as categorias preenchidas');
  });
});
