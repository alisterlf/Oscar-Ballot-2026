import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { EMPTY } from 'rxjs';
import portuguese from '../../public/i18n/pt-BR.json';
import edition from '../../editions/2026.json';
import { App } from './app';
import { routes } from './app.routes';
import { Backend } from './backend/backend';
import { emptyBallot } from './ballot/ballot';
import { LanguageService } from './language/language-service';
import { Session, SessionState } from './session/session';

const database = {
  open: async () => database,
  readCeremony: async () => new Date(Date.now() + 24 * 60 * 60 * 1000),
  readNominees: async () => ({ ...edition, films: edition.films.map((film) => ({ ...film, title: { 'pt-BR': film.title['en-US'], ...film.title } })) }),
  readImages: async () => null,
  readBallot: async () => emptyBallot(),
  readWatched: async (): Promise<string[]> => [],
};
const ANA: SessionState = { kind: 'joined', id: 'ana', displayName: 'Ana', photoUrl: null, approval: 'pending', role: null };

async function openApp(address: string, state: SessionState = ANA, { settles } = { settles: true }) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideTranslateService(),
      { provide: Backend, useValue: database },
      { provide: Session, useValue: { state: signal(state), start: () => {} } },
      { provide: LanguageService, useValue: { current: signal('pt-BR') } },
      { provide: SwUpdate, useValue: { isEnabled: false, versionUpdates: EMPTY, unrecoverable: EMPTY } },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('pt-BR', portuguese);
  translate.use('pt-BR');
  const fixture = TestBed.createComponent(App);
  await TestBed.inject(Router).navigateByUrl(address);
  if (settles) await fixture.whenStable();
  const page: HTMLElement = fixture.nativeElement;
  const tabs = () => [...page.querySelectorAll<HTMLAnchorElement>('nav a')];
  return {
    settle: () => fixture.whenStable(),
    button: (name: string) => [...page.querySelectorAll('button')].find(({ textContent }) => textContent!.trim() === name)!,
    main: () => page.querySelector('main')!.textContent,
    tabs: () => tabs().map(({ textContent }) => textContent!.trim()),
    current: () =>
      tabs()
        .filter((tab) => tab.getAttribute('aria-current') === 'page')
        .map(({ textContent }) => textContent!.trim()),
    go: async (name: string) => {
      tabs()
        .find(({ textContent }) => textContent!.trim() === name)!
        .click();
      await fixture.whenStable();
    },
  };
}

// The test browser has no canvas, and says so every time.
beforeEach(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));

describe('the bottom bar', () => {
  it('leads to the Ballot, the Films, the Groups and the Leaderboard, and shows where the person is', async () => {
    const { main, tabs, current, go } = await openApp('/');
    expect(tabs()).toEqual(['Cartela', 'Filmes', 'Grupos', 'Classificação']);
    expect(current()).toEqual(['Cartela']);
    await go('Filmes');
    expect(current()).toEqual(['Filmes']);
    expect(main()).toContain('0/50');
    await go('Grupos');
    expect(current()).toEqual(['Grupos']);
    expect(main()).toContain('Você pode criar grupos, e entrar neles, depois');
    await go('Classificação');
    expect(current()).toEqual(['Classificação']);
    expect(main()).toContain('A classificação ainda não está pronta.');
    await go('Cartela');
    expect(main()).toContain('Oi, Ana');
  });

  it('gives its place to the picks in a Category', async () => {
    const { main, tabs } = await openApp('/category/sound');
    expect(main()).toContain('Próxima');
    expect(tabs()).toEqual([]);
  });

  it.each(['/', '/films', '/groups'])('is only for people who have joined: %s', async (address) => {
    const { main, tabs } = await openApp(address, { kind: 'signed-out' });
    expect(tabs()).toEqual([]);
    expect(main()).toContain('Fazer login com o Google');
  });
});

describe('while the Watched marks are on their way', () => {
  it.each([
    ['/', 'Oi, Ana'],
    ['/category/sound', 'Próxima'],
    ['/films', 'Abrindo…'],
  ])('only the Films wait: %s', async (address, shown) => {
    vi.spyOn(database, 'readWatched').mockReturnValue(new Promise(() => {}));
    const { main } = await openApp(address, ANA, { settles: false });
    await vi.waitFor(() => expect(main()).toContain(shown));
  });
});

describe('when the Watched marks cannot be read', () => {
  it('only the Films do not open, until it works', async () => {
    const reading = vi.spyOn(database, 'readWatched').mockRejectedValue(new Error('no'));
    const { main, go, button, settle } = await openApp('/');
    expect(main()).toContain('Oi, Ana');
    await go('Filmes');
    expect(main()).toContain('O app não abriu.');
    reading.mockResolvedValue(['f1']);
    button('Tentar de novo').click();
    await settle();
    expect(main()).toContain('1/50');
  });
});

describe('the way to the Winners', () => {
  const inTheMiddle = () => new Date(Date.now() - 60 * 60 * 1000);
  const link = () => document.querySelector<HTMLAnchorElement>('app-winners-button a');
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it.each(['admin', 'scorekeeper'] as const)('is on every tab for the %s, once the Lock has passed', async (role) => {
    vi.spyOn(database, 'readCeremony').mockResolvedValue(inTheMiddle());
    const { go } = await openApp('/', { ...ANA, approval: 'approved', role } as SessionState);
    expect(link()!.getAttribute('href')).toBe('/admin/winners');
    expect(link()!.textContent).toContain('Lançar vencedor');
    await go('Classificação');
    expect(link()).not.toBeNull();
  });

  it('is not there before the Lock, or for other players', async () => {
    await openApp('/', { ...ANA, approval: 'approved', role: 'admin' } as SessionState);
    expect(link()).toBeNull();
    TestBed.resetTestingModule();
    vi.spyOn(database, 'readCeremony').mockResolvedValue(inTheMiddle());
    await openApp('/', { ...ANA, approval: 'approved' } as SessionState);
    expect(link()).toBeNull();
  });

  // The app opens on the Ballot, so this is the first thing that says it.
  it('says that there is something to check, when a Winner did not go out', async () => {
    vi.spyOn(database, 'readCeremony').mockResolvedValue(inTheMiddle());
    localStorage.setItem('winners.2026', JSON.stringify([{ category: 'sound', winners: ['sound-f1'], state: 'waiting', at: 0 }]));
    await openApp('/', { ...ANA, approval: 'approved', role: 'admin' } as SessionState);
    expect(link()!.textContent).toContain('Confira os vencedores');
  });
});
