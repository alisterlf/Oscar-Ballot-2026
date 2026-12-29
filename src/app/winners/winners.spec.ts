import { signal } from '@angular/core';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatButtonToggleHarness } from '@angular/material/button-toggle/testing';
import { MatListOptionHarness } from '@angular/material/list/testing';
import { MatSlideToggleHarness } from '@angular/material/slide-toggle/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import edition from '../../../editions/2026.json';
import portuguese from '../../../public/i18n/pt-BR.json';
import { routes } from '../app.routes';
import { Backend } from '../backend/backend';
import type { EditionNow } from '../backend/firebase-backend';
import { emptyBallot } from '../ballot/ballot';
import { LanguageService } from '../language/language-service';
import { Session, type SessionState } from '../session/session';

const list = { ...edition, films: edition.films.map((film) => ({ ...film, title: { 'pt-BR': film.title['en-US'], ...film.title } })) };
const HOUR = 60 * 60 * 1000;

/** Stands in for the database and the server. As in the real one, a new Winner reaches every phone that is watching. */
class FakeDatabase {
  now: EditionNow = { ceremony: new Date(Date.now() - HOUR), announcements: [], liveUpdates: true };
  received: [category: string, winners: string[]][] = [];
  answer: () => Promise<'saved' | 'before-lock' | 'not-allowed'> = async () => 'saved';
  private watching: ((now: EditionNow) => void) | null = null;

  open = async () => this;
  readCeremony = async () => this.now.ceremony;
  readNominees = async () => list;
  readImages = async () => null;
  readBallot = async () => emptyBallot();
  watchEdition = (_: string, changed: (now: EditionNow) => void) => {
    this.watching = changed;
    changed(this.now);
    return () => (this.watching = null);
  };
  enterWinners = async (_: string, category: string, winners: string[]) => {
    this.received.push([category, winners]);
    const answer = await this.answer();
    if (answer === 'saved') this.announce(category, winners);
    return answer;
  };
  saveLiveUpdates = async (_: string, liveUpdates: boolean) => this.change({ liveUpdates });

  /** As another phone would. */
  announce(category: string, winners: string[]) {
    this.change({ announcements: [...this.now.announcements, { category, winners, at: new Date() }] });
  }
  change(changes: Partial<EditionNow>) {
    this.now = { ...this.now, ...changes };
    this.watching?.(this.now);
  }
}

async function open(database = new FakeDatabase(), role: 'admin' | 'scorekeeper' | null = 'admin', address = '/admin/winners', shows = '/24') {
  const state = signal<SessionState>({ kind: 'joined', id: 'ana', displayName: 'Ana', photoUrl: null, approval: 'approved', role });
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideTranslateService(),
      { provide: Backend, useValue: database },
      { provide: Session, useValue: { state, start: async () => {} } },
      { provide: LanguageService, useValue: { current: signal('pt-BR') } },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('pt-BR', portuguese);
  translate.use('pt-BR');
  // Without this, the router does not hear the browser going back.
  TestBed.inject(Router).setUpLocationChangeListener();
  const { fixture } = await RouterTestingHarness.create(address);
  const page: HTMLElement = fixture.nativeElement;
  if (role) await vi.waitFor(() => expect(page.textContent).toContain(shows));
  const everywhere = TestbedHarnessEnvironment.loader(fixture);
  /** Only the grid has it, so it is empty while a Category is open. */
  const bar = () => (page.querySelector('.bar')?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    database,
    page,
    bar,
    says: (text: string) => vi.waitFor(() => expect(bar()).toContain(text)),
    /** What a Category shows in the grid. */
    cell: (category: string) => [...page.querySelectorAll('.grid a')].map(({ textContent }) => textContent!.replace(/\s+/g, ' ').trim()).find((text) => text.startsWith(category))!,
    tap: async (text: string | RegExp) => (await everywhere.getHarness(MatButtonHarness.with({ text }))).click(),
    offers: async (text: string) => (await everywhere.getAllHarnesses(MatButtonHarness.with({ text }))).length > 0,
    pick: async (text: RegExp) => (await everywhere.getHarness(MatListOptionHarness.with({ fullText: text }))).toggle(),
    chosen: async () => Promise.all((await everywhere.getAllHarnesses(MatListOptionHarness.with({ selected: true }))).map((option) => option.getFullText())),
    tie: async () => (await everywhere.getHarness(MatButtonToggleHarness.with({ text: 'É empate' }))).toggle(),
    live: () => everywhere.getHarness(MatSlideToggleHarness),
  };
}

const seconds = (count: number) => vi.advanceTimersByTimeAsync(count * 1000);

beforeEach(() => {
  // The test browser has no canvas, and says so every time.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('entering a Winner', () => {
  it('takes two taps, and goes out by itself after 8 seconds', async () => {
    const { tap, pick, says, database, cell, page } = await open();
    await tap(/^Som/);
    await pick(/Pecadores/);
    await says('Som');
    expect(cell('Som')).toContain('Pecadores');
    await seconds(7);
    expect(database.received).toEqual([]);
    await seconds(1.5);
    expect(database.received).toEqual([['sound', ['sound-sinners']]]);
    expect(page.textContent).toContain('1/24');
  });

  it('sends nothing when it is undone', async () => {
    const { tap, pick, says, database, cell } = await open();
    await tap(/^Som/);
    await pick(/Pecadores/);
    await says('Som');
    await tap('Desfazer');
    await seconds(10);
    expect(database.received).toEqual([]);
    expect(cell('Som')).toBe('Som');
  });

  it('can go out before the 8 seconds', async () => {
    const { tap, pick, says, database } = await open();
    await tap(/^Som/);
    await pick(/Pecadores/);
    await says('Som');
    await tap('Enviar já');
    await seconds(10);
    expect(database.received).toEqual([['sound', ['sound-sinners']]]);
  });

  it('goes out at once when another one is entered', async () => {
    const { tap, pick, says, database } = await open();
    await tap(/^Som/);
    await pick(/Pecadores/);
    await says('Som');
    await tap(/^Elenco/);
    await pick(/Hamnet/);
    await says('Elenco');
    expect(database.received).toEqual([['sound', ['sound-sinners']]]);
    await seconds(9);
    expect(database.received).toEqual([
      ['sound', ['sound-sinners']],
      ['casting', ['casting-hamnet']],
    ]);
  });

  it('shows the Winners that others enter, and the last one that went out', async () => {
    const { database, cell, says, page } = await open();
    database.announce('casting', ['casting-hamnet']);
    await says('Elenco, enviado às');
    expect(cell('Elenco')).toContain('Hamnet');
    expect(page.textContent).toContain('1/24');
  });

  it.each([null, new Date(Date.now() + 24 * HOUR)])('waits for the Lock, when the Ceremony is on %s', async (ceremony) => {
    const database = new FakeDatabase();
    database.now.ceremony = ceremony;
    const { page } = await open(database);
    await vi.waitFor(() => expect(page.textContent).toContain(ceremony ? 'depois que os palpites fecharem' : 'ainda não foi cadastrada'));
    expect(page.querySelector('.grid')).toBeNull();
  });

  it('shows nothing to anyone else', async () => {
    const { page } = await open(new FakeDatabase(), null);
    expect(page.querySelector('.grid, .bar')).toBeNull();
  });
});

describe('the page of a Category', () => {
  it('goes back to the grid with the arrow, and sends nothing', async () => {
    const { tap, page, database } = await open();
    await tap(/^Som/);
    await vi.waitFor(() => expect(page.querySelector('h1')!.textContent).toBe('Som'));
    page.querySelector<HTMLButtonElement>('[aria-label="Voltar para os vencedores"]')!.click();
    await vi.waitFor(() => expect(page.querySelector('.grid')).not.toBeNull());
    await seconds(10);
    expect(database.received).toEqual([]);
  });

  // The app was closed there, or the address was typed.
  it('works when the app opens on it', async () => {
    const { pick, says, page } = await open(new FakeDatabase(), 'admin', '/admin/winners/sound', 'Pecadores');
    expect(page.querySelector('.grid')).toBeNull();
    await pick(/Pecadores/);
    await says('Som, sai em');
    expect(TestBed.inject(Router).url).toBe('/admin/winners');
  });

  it('shows nothing to anyone else', async () => {
    const { page } = await open(new FakeDatabase(), null, '/admin/winners/sound');
    expect(page.querySelector('mat-selection-list')).toBeNull();
  });

  it.each([
    ['there is no such Category', '/admin/winners/dancing', -HOUR],
    ['people can still pick', '/admin/winners/sound', 24 * HOUR],
  ])('leads to the grid when %s', async (_, address, ceremony) => {
    const database = new FakeDatabase();
    database.now.ceremony = new Date(Date.now() + ceremony);
    await open(database, 'admin', address);
    expect(TestBed.inject(Router).url).toBe('/admin/winners');
  });
});

describe('changing what was sent', () => {
  const sent = (...winners: string[]) => {
    const database = new FakeDatabase();
    database.announce('casting', winners);
    return open(database);
  };

  it('enters a tie with both Winners', async () => {
    const { tap, tie, pick, says, database } = await open();
    await tap(/^Elenco/);
    await tie();
    await pick(/Hamnet/);
    await pick(/Pecadores/);
    await says('Empate: Hamnet');
    await tap('Enviar já');
    expect(database.received).toEqual([['casting', ['casting-hamnet', 'casting-sinners']]]);
  });

  it('adds the second Winner of a tie later', async () => {
    const { tap, tie, pick, says, database, chosen } = await sent('casting-hamnet');
    await tap(/^Elenco/);
    await tie();
    expect((await chosen()).join()).toContain('Hamnet');
    await pick(/Pecadores/);
    await says('Empate');
    await tap('Enviar já');
    expect(database.received).toEqual([['casting', ['casting-hamnet', 'casting-sinners']]]);
  });

  it('replaces a wrong Winner', async () => {
    const { tap, pick, says, database, cell } = await sent('casting-hamnet');
    await tap(/^Elenco/);
    await pick(/Pecadores/);
    await says('sai em');
    await tap('Enviar já');
    await vi.waitFor(() => expect(cell('Elenco')).not.toContain('Hamnet'));
    expect(database.received).toEqual([['casting', ['casting-sinners']]]);
  });

  // The older one arriving last would undo the correction.
  it('waits for the answer to the wrong Winner before sending the right one', async () => {
    const { tap, pick, says, database } = await open();
    let answer = () => {};
    database.answer = () => new Promise((resolve) => (answer = () => resolve('saved')));
    await tap(/^Elenco/);
    await pick(/Hamnet/);
    await says('sai em');
    await tap('Enviar já');
    await says('enviando');
    await tap(/^Elenco/);
    await pick(/Pecadores/);
    await says('sai em');
    await tap('Enviar já');
    await seconds(1);
    expect(database.received).toEqual([['casting', ['casting-hamnet']]]);
    answer();
    await vi.waitFor(() => expect(database.received).toHaveLength(2));
    expect(database.received[1]).toEqual(['casting', ['casting-sinners']]);
  });

  it('takes a Winner back', async () => {
    const { tap, says, database, cell } = await sent('casting-hamnet');
    await tap(/^Elenco/);
    await tap('Retirar o vencedor');
    await says('Sem vencedor');
    await tap('Enviar já');
    await vi.waitFor(() => expect(cell('Elenco')).toBe('Elenco'));
    expect(database.received).toEqual([['casting', []]]);
  });
});

describe('a Winner that did not go out', () => {
  const enter = async (database = new FakeDatabase()) => {
    const screen = await open(database);
    await screen.tap(/^Som/);
    await screen.pick(/Pecadores/);
    await screen.says('sai em');
    return screen;
  };
  const connection = (online: boolean) => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  };

  it('is not sent when the connection is lost, not even after it is back, and the app says so', async () => {
    const { database, says, cell, tap } = await enter();
    connection(false);
    await says('sem conexão');
    connection(true);
    await seconds(20);
    expect(database.received).toEqual([]);
    expect(cell('Som')).toBe('Som');
    await tap('Tentar de novo');
    await says('sai em');
    await seconds(9);
    expect(database.received).toHaveLength(1);
  });

  it('is not sent when the phone slept through the 8 seconds', async () => {
    const { database, says } = await enter();
    vi.setSystemTime(Date.now() + 60_000);
    await says('o celular dormiu');
    expect(database.received).toEqual([]);
  });

  it('is not sent when the app was closed, and the app says so when it opens again', async () => {
    await enter();
    TestBed.resetTestingModule();
    const { database, says, tap } = await open();
    await says('o app fechou');
    await seconds(20);
    expect(database.received).toEqual([]);
    await tap('Entendi');
    TestBed.resetTestingModule();
    expect((await open()).bar()).not.toContain('o app fechou');
  });

  it('is forgotten once someone else enters the same Winner, also if that is corrected later', async () => {
    const { database, says, bar } = await enter();
    connection(false);
    await says('sem conexão');
    database.announce('sound', ['sound-sinners']);
    await says('enviado às');
    database.announce('sound', ['sound-f1']);
    await seconds(1);
    expect(bar()).toContain('enviado às');
  });

  it('says when it cannot tell whether the server got it', async () => {
    const { database, says, tap } = await enter();
    database.answer = () => Promise.reject(new Error('lost'));
    await tap('Enviar já');
    await says('Não deu para confirmar o envio');
  });

  // It is out, so it needs no other 8 seconds.
  it('says when it went out and the points may not be counted, and counts again', async () => {
    const { database, says, tap, bar } = await enter();
    database.answer = async () => {
      database.announce('sound', ['sound-sinners']);
      throw new Error('lost');
    };
    await tap('Enviar já');
    await says('não deu para confirmar a contagem');
    database.answer = async () => 'saved';
    await tap('Contar de novo');
    await vi.waitFor(() => expect(database.received).toHaveLength(2));
    await vi.waitFor(() => expect(bar()).toContain('enviado às'));
  });

  it('says when the person is no longer a Scorekeeper', async () => {
    const { database, says, tap, offers } = await enter();
    database.answer = async () => 'not-allowed';
    await tap('Enviar já');
    await says('você não pode mais');
    expect(await offers('Tentar de novo')).toBe(false);
  });
});

describe('live updates', () => {
  it('are switched off and on by the Admin', async () => {
    const { live, database, page } = await open();
    expect(await (await live()).isChecked()).toBe(true);
    await (await live()).uncheck();
    expect(database.now.liveUpdates).toBe(false);
    expect(page.textContent).toContain('Desligada');
    await (await live()).check();
    expect(database.now.liveUpdates).toBe(true);
  });

  it('stay as they were when the change was not saved', async () => {
    const { live, database, page } = await open();
    database.saveLiveUpdates = () => Promise.reject(new Error('offline'));
    await (await live()).toggle();
    await vi.waitFor(() => expect(page.textContent).toContain('Não mudou'));
    expect(await (await live()).isChecked()).toBe(true);
  });

  it('are not for a Scorekeeper', async () => {
    const { live, page } = await open(new FakeDatabase(), 'scorekeeper');
    await expect(live()).rejects.toThrow();
    expect(page.textContent).not.toContain('Escolher ajudantes');
  });
});
