import { signal } from '@angular/core';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatMenuHarness } from '@angular/material/menu/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { EMPTY } from 'rxjs';
import portuguese from '../../../public/i18n/pt-BR.json';
import { App } from '../app';
import { routes } from '../app.routes';
import { Backend } from '../backend/backend';
import type { Account, Profile } from '../backend/firebase-backend';
import { LanguageService } from '../language/language-service';

/** Stands in for the database, the server and Google. */
class FakeBackend {
  account: Account | null = { id: 'ana', googleName: 'Ana', photoUrl: null };
  approval: Profile['approval'] = 'approved';
  working = true;
  erased = false;
  private tell: (account: Account | null) => void = () => {};

  open = async () => this;
  watchAccount = (tell: (account: Account | null) => void) => {
    this.tell = tell;
    tell(this.account);
  };
  readProfile = async (): Promise<Profile> => ({ displayName: 'Ana', photoUrl: null, language: 'pt-BR', approval: this.approval, role: null, hasEmail: true, invites: [] });
  eraseAccount = async () => {
    if (!this.working) throw new Error('offline');
    this.erased = true;
  };
  signOut = async () => this.tell(null);
}

async function openApp(address: string, prepare: (backend: FakeBackend) => void = () => {}) {
  const backend = new FakeBackend();
  prepare(backend);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideTranslateService(),
      { provide: Backend, useValue: backend },
      { provide: LanguageService, useValue: { current: signal('pt-BR'), choose: async () => {} } },
      { provide: SwUpdate, useValue: { isEnabled: false, versionUpdates: EMPTY, unrecoverable: EMPTY } },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('pt-BR', portuguese);
  translate.use('pt-BR');
  const fixture = TestBed.createComponent(App);
  const router = TestBed.inject(Router);
  // Only a real start does this by itself. Without it, going back changes the address and not the page.
  router.setUpLocationChangeListener();
  await router.navigateByUrl(address);
  await fixture.whenStable();
  const everywhere = TestbedHarnessEnvironment.documentRootLoader(fixture);
  return {
    backend,
    address: () => router.url,
    go: async (address: string) => {
      await router.navigateByUrl(address);
      await fixture.whenStable();
    },
    main: () => (fixture.nativeElement as HTMLElement).querySelector('main')!.textContent!.replace(/\s+/g, ' '),
    choose: async (text: string) => (await everywhere.getHarness(MatMenuHarness)).clickItem({ text }),
    tap: async (text: string) => (await everywhere.getHarness(MatButtonHarness.with({ text }))).click(),
  };
}

// The test browser has no canvas, and says so every time.
beforeEach(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));

describe('erasing the account', () => {
  it('says what will be lost, erases it, and ends on the first page', async () => {
    const { go, choose, tap, main, address, backend } = await openApp('/leaderboard');
    await go('/privacy');
    await choose('Apagar minha conta');
    await vi.waitFor(() => expect(address()).toBe('/erase-account'));
    expect(main()).toContain('Apagar sua conta?');
    expect(main()).toContain('Sua cartela: palpites e torcidas');
    expect(main()).toContain('Seu login: nome, e-mail e foto do Google');
    expect(main()).toContain('Tudo é apagado na hora, e não dá para desfazer.');
    expect(backend.erased).toBe(false);
    await tap('Apagar minha conta');
    await vi.waitFor(() => expect(address()).toBe('/'));
    expect(backend.erased).toBe(true);
    expect(main()).toContain('Sua conta foi apagada.');
  });

  it('goes back to where the person was, and erases nothing, when they change their mind', async () => {
    const { go, choose, tap, address, backend } = await openApp('/leaderboard');
    await go('/privacy');
    await choose('Apagar minha conta');
    await vi.waitFor(() => expect(address()).toBe('/erase-account'));
    await tap('Cancelar');
    await vi.waitFor(() => expect(address()).toBe('/privacy'));
    expect(backend.erased).toBe(false);
  });

  it('leads to the first page when it was opened by its address', async () => {
    const { tap, address, backend } = await openApp('/erase-account');
    await tap('Cancelar');
    await vi.waitFor(() => expect(address()).toBe('/'));
    expect(backend.erased).toBe(false);
  });

  it.each(['pending', 'blocked'] as const)('is also for someone who is not approved: %s', async (approval) => {
    const { go, choose, tap, main, address, backend } = await openApp('/leaderboard', (backend) => (backend.approval = approval));
    await go('/privacy');
    await choose('Apagar minha conta');
    await vi.waitFor(() => expect(address()).toBe('/erase-account'));
    await tap('Apagar minha conta');
    await vi.waitFor(() => expect(address()).toBe('/'));
    expect(backend.erased).toBe(true);
    expect(main()).toContain('Sua conta foi apagada.');
  });

  it('asks who it is first, when nobody is signed in', async () => {
    const { main } = await openApp('/erase-account', (backend) => (backend.account = null));
    expect(main()).toContain('Fazer login com o Google');
    expect(main()).not.toContain('Apagar sua conta?');
  });

  it('says next to the button when it did not work, and can try again', async () => {
    const { tap, main, address, backend } = await openApp('/erase-account', (backend) => (backend.working = false));
    await tap('Apagar minha conta');
    expect(main()).toContain('Não deu para confirmar que sua conta foi apagada.');
    expect(address()).toBe('/erase-account');
    backend.working = true;
    await tap('Apagar minha conta');
    await vi.waitFor(() => expect(address()).toBe('/'));
    expect(main()).toContain('Sua conta foi apagada.');
  });
});
