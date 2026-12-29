import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import portuguese from '../../../public/i18n/pt-BR.json';
import edition from '../../../editions/2026.json';
import { routes } from '../app.routes';
import { Backend } from '../backend/backend';
import { type Ballot, emptyBallot } from '../ballot/ballot';
import { LanguageService } from '../language/language-service';
import type { Card } from '../people/person';
import { Session, SessionState } from '../session/session';
import type { Totals } from '../totals/totals';

/** As the load saves it: without a Brazilian title, the Academy's. */
const list = { ...edition, films: edition.films.map((film) => ({ ...film, title: { 'pt-BR': film.title['en-US'], ...film.title } })) };
const TOMORROW = () => new Date(Date.now() + 26 * 60 * 60 * 1000);
const YESTERDAY = () => new Date(Date.now() - 24 * 60 * 60 * 1000);

const refused = () => Object.assign(new Error('no'), { code: 'permission-denied' });
const MINE: Ballot = { predictions: { sound: 'sound-f1', casting: 'casting-hamnet' }, favorites: { sound: 'sound-sirat' } };
const BIAS: Ballot = { predictions: { sound: 'sound-f1', casting: 'casting-sinners' }, favorites: { sound: 'sound-sirat', casting: 'casting-sinners' } };

/** Stands in for the database, with the access rules that matter here. Ana is the one with the phone. */
class FakeDatabase {
  ballots: Record<string, Ballot> = { ana: MINE, bia: BIAS };
  cards: Card[] = [
    { id: 'bia', displayName: 'Bia', photoUrl: null },
    { id: 'ana', displayName: 'Ana', photoUrl: null },
    { id: 'alvaro', displayName: 'Álvaro', photoUrl: null },
  ];
  /** Only the Admin can read these. */
  notApproved: Card[] = [{ id: 'duda', displayName: 'Duda', photoUrl: null }];
  totals: Totals | null = null;
  isOnline = true;
  asked = { cards: 0, totals: 0 };
  constructor(
    readonly ceremony: Date,
    private readonly me: { approval: string; role: string | null },
  ) {}

  private answer<T>(isAllowed: boolean, value: T): T {
    if (!this.isOnline) throw new Error('offline');
    if (!isAllowed) throw refused();
    return value;
  }
  private readonly isApproved = () => this.me.approval === 'approved';
  private readonly isOver = () => +this.ceremony < Date.now();

  open = async () => this;
  readCeremony = async () => this.ceremony;
  readNominees = async () => list;
  readImages = async () => null;
  readWatched = async () => [];
  readBallot = async (_: string, person: string) => {
    const isOpen = person === 'ana' || this.me.role === 'admin' || (this.isApproved() && this.isOver() && this.cards.some(({ id }) => id === person));
    return this.answer(isOpen, this.ballots[person] ?? emptyBallot());
  };
  readCards = async () => {
    this.asked.cards++;
    return this.answer(this.isApproved(), this.cards);
  };
  readCard = async (person: string) => {
    const card = this.answer(this.isApproved(), this.cards).find(({ id }) => id === person);
    if (card) return { ...card, isApproved: true };
    const other = this.answer(this.me.role === 'admin', this.notApproved).find(({ id }) => id === person);
    return other ? { ...other, isApproved: false } : null;
  };
  readTotals = async () => {
    this.asked.totals++;
    return this.answer(this.isApproved() && this.isOver(), this.totals);
  };
}

type Me = Partial<Extract<SessionState, { kind: 'joined' }>>;

async function openAddress(address: string, ceremony: Date, { me = {}, change = () => {} }: { me?: Me; change?: (database: FakeDatabase) => void } = {}) {
  const state = { kind: 'joined', id: 'ana', displayName: 'Ana', photoUrl: null, approval: 'approved', role: null, ...me } as const;
  const database = new FakeDatabase(ceremony, state);
  change(database);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideTranslateService(),
      { provide: Backend, useValue: database },
      { provide: Session, useValue: { state: signal<SessionState>(state), start: () => {} } },
      { provide: LanguageService, useValue: { current: signal('pt-BR') } },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('pt-BR', portuguese);
  translate.use('pt-BR');
  TestBed.inject(Router).setUpLocationChangeListener();
  const harness = await RouterTestingHarness.create(address);
  const page = harness.fixture.nativeElement as HTMLElement;
  const settle = () => harness.fixture.whenStable();
  await vi.waitFor(() => expect(page.textContent).not.toContain('Abrindo'));
  const control = (text: string) => [...page.querySelectorAll<HTMLElement>('a, button')].find((one) => (one.getAttribute('aria-label') ?? one.textContent!).includes(text));
  return {
    database,
    page,
    settle,
    control,
    says: (text: string) => vi.waitFor(() => expect(page.textContent).toContain(text)),
    title: () => page.querySelector('h1')!.textContent!.trim(),
    press: async (text: string) => {
      control(text)!.click();
      await settle();
    },
    /** One Category of the page, by its name. */
    category: (name: string) => [...page.querySelectorAll('li')].find((one) => one.querySelector('h2')?.textContent === name)!,
  };
}

const ADMIN: Me = { role: 'admin' };
const posters = (part: Element) => [...part.querySelectorAll('app-poster svg')].map((one) => one.getAttribute('aria-label'));

// The test browser has no canvas, and says so every time.
beforeEach(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));

describe('finding the Ballots of other people', () => {
  it('goes from the own Ballot to a list with everyone else, by name, and to the Ballot of one of them', async () => {
    const { press, title, page, says } = await openAddress('/', YESTERDAY());
    await press('Ver as cartelas dos outros');
    await says('Bia');
    expect(title()).toBe('Cartelas');
    expect([...page.querySelectorAll('mat-nav-list a')].map((one) => one.textContent!.trim())).toEqual(['Álvaro', 'Bia']);
    await press('Bia');
    await vi.waitFor(() => expect(title()).toBe('Cartela de Bia'));
    await press('Voltar');
    await vi.waitFor(() => expect(title()).toBe('Cartelas'));
  });

  it.each([
    ['before the Lock', TOMORROW(), {}],
    ['before the Lock, also to the Admin', TOMORROW(), ADMIN],
    ['to a Pending User', YESTERDAY(), { approval: 'pending' }],
    ['to a Blocked User', YESTERDAY(), { approval: 'blocked' }],
  ] as [string, Date, Me][])('is not offered %s', async (_, ceremony, me) => {
    const { control, page } = await openAddress('/', ceremony, { me });
    expect(page.textContent).toContain('Oi, Ana');
    expect(control('Ver as cartelas dos outros')).toBeUndefined();
  });

  it('by its address says when they open, and asks the database for nobody', async () => {
    const { says, database } = await openAddress('/ballots', TOMORROW());
    await says('As cartelas dos outros abrem quando os palpites fecham, para quem já foi aprovado.');
    expect(database.asked.cards).toBe(0);
  });

  it('looks again every time the list opens, because someone may have been let in or shut out', async () => {
    const { says, press, database, page } = await openAddress('/ballots', YESTERDAY());
    await says('Bia');
    await press('Voltar para a cartela');
    database.cards = [{ id: 'caio', displayName: 'Caio', photoUrl: null }];
    await press('Ver as cartelas dos outros');
    await says('Caio');
    expect(page.textContent).not.toContain('Bia');
  });

  it('without a connection says so, and can try again', async () => {
    const { says, press, database } = await openAddress('/ballots', YESTERDAY(), {
      change: (database) => (database.readCards = async () => Promise.reject(new Error('offline'))),
    });
    await says('Confira sua conexão');
    database.readCards = async () => database.cards;
    await press('Tentar de novo');
    await says('Bia');
  });
});

describe('the Ballot of someone else', () => {
  it('shows their picks in every Category', async () => {
    const { page, category } = await openAddress('/ballots/bia', YESTERDAY());
    await vi.waitFor(() => expect(page.querySelectorAll('li').length).toBe(24));
    expect(posters(category('Som'))).toEqual(['F1: O Filme', 'Sirât']);
    expect(posters(category('Elenco'))).toEqual(['Pecadores']);
    expect(page.textContent).not.toContain('podem ver esta cartela agora');
  });

  it('is compared with the own one: whose is which, and where the picks are the same', async () => {
    const { press, says, page, category } = await openAddress('/ballots/bia', YESTERDAY());
    await says('Comparar com a minha');
    await press('Comparar com a minha');
    expect(page.textContent).toContain('Mesmo palpite em 1 de 24');
    expect(page.textContent).toContain('Mesma torcida em 1 de 24');
    expect(posters(category('Som'))).toEqual(['F1: O Filme', 'Sirât', 'F1: O Filme', 'Sirât']);
    expect(category('Som').textContent).toContain('Mesmo palpite e mesma torcida');
    // Bia's comes first. Mine has no Favorite there.
    expect(posters(category('Elenco'))).toEqual(['Pecadores', 'Hamnet: A Vida Antes de Hamlet']);
    expect(category('Elenco').textContent).not.toContain('Mesm');
    expect(category('Ator').textContent).not.toContain('Mesm');
    await press('Comparar com a minha');
    expect(posters(category('Som'))).toEqual(['F1: O Filme', 'Sirât']);
  });

  // This phone read the own Ballot when the app opened, and another one changed it before the Lock.
  it('is compared with the own one as it is now', async () => {
    const { press, says, page, category, database } = await openAddress('/', YESTERDAY());
    database.ballots['ana'] = { predictions: { casting: 'casting-sinners' }, favorites: {} };
    await press('Ver as cartelas dos outros');
    await says('Bia');
    await press('Bia');
    await says('Comparar com a minha');
    await press('Comparar com a minha');
    expect(category('Elenco').textContent).toContain('Mesmo palpite');
    expect(page.textContent).toContain('Mesma torcida em 0 de 24');
  });

  it('says in words whose picks are which, for people who do not see the marks', async () => {
    const { press, says, category } = await openAddress('/ballots/bia', YESTERDAY());
    await says('Comparar com a minha');
    const words = (part: Element) => [...part.querySelectorAll('.cdk-visually-hidden')].map((one) => one.textContent!.trim());
    expect(words(category('Som'))).toEqual(['Vai ganhar', 'Torcida']);
    expect(words(category('Elenco'))).toEqual(['Vai ganhar, Torcida']);
    await press('Comparar com a minha');
    expect([...category('Som').querySelectorAll('[role="group"]')].map((one) => one.getAttribute('aria-label'))).toEqual(['Bia', 'Você']);
  });

  it.each([
    ['before the Lock', TOMORROW(), {}, 'bia'],
    ['to a Pending User', YESTERDAY(), { approval: 'pending' }, 'bia'],
    ['of someone who is not approved', YESTERDAY(), {}, 'duda'],
    ['of nobody', YESTERDAY(), ADMIN, 'zeca'],
  ] as [string, Date, Me, string][])('stays closed %s, with the same words', async (_, ceremony, me, person) => {
    const { says, page } = await openAddress(`/ballots/${person}`, ceremony, { me });
    await says('Você não pode ver esta cartela agora.');
    expect(page.textContent).not.toContain('Duda');
    expect(page.querySelectorAll('li').length).toBe(0);
  });

  it('opens to the Admin before the Lock, and says that it is still private', async () => {
    const { says, page } = await openAddress('/ballots/bia', TOMORROW(), { me: ADMIN });
    await says('Só você e Bia podem ver esta cartela agora.');
    expect(page.querySelectorAll('li').length).toBe(24);
  });

  // The clock of the phone is late, and the database already opened it.
  it('is not called private to anyone but the Admin', async () => {
    const { says, page } = await openAddress('/ballots/bia', TOMORROW(), {
      change: (database) => (database.readBallot = async (_, person) => database.ballots[person]),
    });
    await says('Comparar com a minha');
    expect(page.textContent).not.toContain('podem ver esta cartela agora');
  });

  it('of someone who is not approved opens to the Admin, also after the Lock', async () => {
    const { says, title } = await openAddress('/ballots/duda', YESTERDAY(), { me: ADMIN });
    await says('Só você e Duda podem ver esta cartela agora.');
    expect(title()).toBe('Cartela de Duda');
  });

  it('says when the person picked nobody', async () => {
    const { says, page, control } = await openAddress('/ballots/alvaro', YESTERDAY());
    await says('Álvaro não escolheu ninguém.');
    expect(page.querySelectorAll('li').length).toBe(0);
    expect(control('Comparar com a minha')).toBeUndefined();
  });

  it('is not compared with itself', async () => {
    const { page, control } = await openAddress('/ballots/ana', YESTERDAY());
    await vi.waitFor(() => expect(page.querySelectorAll('li').length).toBe(24));
    expect(control('Comparar com a minha')).toBeUndefined();
  });
});

describe('how many people picked each Nominee', () => {
  const TOTALS: Totals = { people: 4, predictions: { sound: { 'sound-f1': 3, 'sound-sirat': 1 } }, favorites: { sound: { 'sound-sirat': 2 } } };
  const nominee = (page: HTMLElement, name: string) => [...page.querySelectorAll('li')].find((one) => one.querySelector('h2')!.textContent === name)!.textContent!;

  it('is in each Category after the Lock', async () => {
    const { page, says } = await openAddress('/category/sound', YESTERDAY(), { change: (database) => (database.totals = TOTALS) });
    await says('Escolhas de 4 pessoas');
    expect(nominee(page, 'F1: O Filme')).toContain('3 palpites');
    expect(nominee(page, 'F1: O Filme')).toContain('0 torcidas');
    expect(nominee(page, 'Sirât')).toContain('1 palpite');
    expect(nominee(page, 'Sirât')).not.toContain('1 palpites');
    expect(nominee(page, 'Sirât')).toContain('2 torcidas');
    expect(nominee(page, 'Pecadores')).toContain('0 palpites');
  });

  it('says that it comes soon, and looks again when a Category opens', async () => {
    const { page, says, database, press } = await openAddress('/category/sound', YESTERDAY());
    await says('Os totais de todo mundo aparecem aqui em alguns minutos.');
    expect(page.textContent).not.toContain('palpites ');
    database.totals = TOTALS;
    await press('Voltar para a cartela');
    await press('Som');
    await says('3 palpites');
  });

  it('shows up by itself while the Category is open', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      const { says, database } = await openAddress('/category/sound', YESTERDAY());
      await says('Os totais de todo mundo aparecem aqui em alguns minutos.');
      database.totals = TOTALS;
      vi.advanceTimersByTime(60_000);
      await says('3 palpites');
      vi.advanceTimersByTime(300_000);
      expect(database.asked.totals).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('is not asked for again once it is here', async () => {
    const { says, database, press } = await openAddress('/category/sound', YESTERDAY(), { change: (database) => (database.totals = TOTALS) });
    await says('3 palpites');
    await press('Voltar para a cartela');
    await press('Som');
    await says('3 palpites');
    expect(database.asked.totals).toBe(1);
  });

  it.each([
    ['before the Lock', TOMORROW(), ADMIN],
    ['by a Pending User', YESTERDAY(), { approval: 'pending' }],
    ['by a Blocked User', YESTERDAY(), { approval: 'blocked' }],
  ] as [string, Date, Me][])('is not asked for %s', async (_, ceremony, me) => {
    const { page, database } = await openAddress('/category/sound', ceremony, { me, change: (database) => (database.totals = TOTALS) });
    expect(page.textContent).toContain('Som');
    expect(page.textContent).not.toContain('palpites ');
    expect(page.textContent).not.toContain('totais');
    expect(database.asked.totals).toBe(0);
  });
});
