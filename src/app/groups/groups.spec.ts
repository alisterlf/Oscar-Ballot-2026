import { type Type, type WritableSignal, signal } from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatMenuHarness } from '@angular/material/menu/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSnackBarHarness } from '@angular/material/snack-bar/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import portuguese from '../../../public/i18n/pt-BR.json';
import type { Mock } from 'vitest';
import { Backend } from '../backend/backend';
import { BallotStore } from '../ballot/ballot-store';
import { LanguageService } from '../language/language-service';
import { Session, SessionState } from '../session/session';
import type { Created, Invitation, Joined, Member, MyGroup, OpenGroup } from './group';
import { GroupPage } from './group-page';
import { InvitePage } from './invite-page';
import { MyGroups } from './my-groups';

/** Stands in for the database and the server. */
class FakeDatabase {
  mine: MyGroup[] = [];
  created: Created = { kind: 'created', group: 'new' };
  group: OpenGroup | null = null;
  invitation: Invitation = { kind: 'ended' };
  joined: Joined = { kind: 'joined', group: 'family' };
  working = true;
  /** What the app asked the server to do. */
  asked: unknown[][] = [];

  open = async () => this;
  private answer<T>(answer: T, ...asked: unknown[]): Promise<T> {
    if (!this.working) return Promise.reject(new Error('offline'));
    if (asked.length) this.asked.push(asked);
    return Promise.resolve(answer);
  }
  readGroups = () => this.answer(this.mine);
  createGroup = (name: string) => this.answer(this.created, 'create', name);
  openGroup = (group: string, edition: string) => this.answer(this.group && structuredClone(this.group), 'open', group, edition);
  openInvite = (token: string) => this.answer(this.invitation, 'open-invite', token);
  joinGroup = (token: string) => this.answer(this.joined, 'join', token);
  leaveGroup = (group: string) => this.answer(undefined, 'leave', group);
  renameGroup = (group: string, name: string) => this.answer(undefined, 'rename', group, name);
  replaceInvite = (group: string) => this.answer('second-link', 'replace-invite', group);
  removeFromGroup = (group: string, person: string) => this.answer(undefined, 'remove', group, person);
}

const ANA = { kind: 'joined', id: 'ana', displayName: 'Ana', photoUrl: null, approval: 'approved', role: null } satisfies SessionState;

async function open<T>(screen: Type<T>, prepare: (database: FakeDatabase) => void = () => {}, state: SessionState = ANA, inputs: object = {}, categories = 24) {
  const database = new FakeDatabase();
  prepare(database);
  const session: { state: WritableSignal<SessionState>; start: () => Promise<void>; lookAgain: Mock<() => Promise<void>> } = {
    state: signal(state),
    start: async () => {},
    lookAgain: vi.fn(async () => session.state.update((state) => ({ ...state }))),
  };
  // As the real one does, each time the person comes back to the app.
  const lookAgain = () => session.lookAgain();
  document.addEventListener('visibilitychange', lookAgain);
  onTestFinished(() => document.removeEventListener('visibilitychange', lookAgain));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTranslateService(),
      { provide: Backend, useValue: database },
      { provide: Session, useValue: session },
      { provide: BallotStore, useValue: { categories: signal(Array.from({ length: categories })), status: signal('open') } },
      { provide: LanguageService, useValue: { current: signal('pt-BR') } },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('pt-BR', portuguese);
  translate.use('pt-BR');
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(screen);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  /** Lets what was asked be answered, and shows it. */
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  await settle();
  const everywhere = TestbedHarnessEnvironment.documentRootLoader(fixture);
  const page = fixture.nativeElement as HTMLElement;
  return {
    database,
    session,
    page,
    /** Where the app went last. */
    address: () => navigate.mock.lastCall && String(navigate.mock.lastCall[0]),
    settle,
    /** Each row of the lists, as people read it. */
    rows: () =>
      [...page.querySelectorAll('.mat-mdc-list-item')].map((row) =>
        [...row.querySelectorAll('[matListItemTitle], [matListItemLine]:not([aria-hidden])')]
          .map((line) => line.textContent!.trim())
          .filter(Boolean)
          .join(' '),
      ),
    tap: async (text: string | RegExp | { label: string }) => {
      const button = typeof text === 'object' && 'label' in text ? { selector: `[aria-label="${text.label}"]` } : { text };
      await (await everywhere.getAllHarnesses(MatButtonHarness.with(button))).at(-1)!.click();
      await settle();
    },
    has: async (text: string | RegExp) => (await everywhere.getAllHarnesses(MatButtonHarness.with({ text }))).length > 0,
    choose: async (button: string, item: string) => {
      const menu = await everywhere.getHarness(MatMenuHarness.with({ selector: `[aria-label="${button}"]` }));
      await menu.clickItem({ text: item });
      await settle();
    },
    type: async (text: string) => (await everywhere.getHarness(MatInputHarness)).setValue(text),
    typed: async () => (await everywhere.getHarness(MatInputHarness)).getValue(),
    message: async () => (await everywhere.getHarness(MatSnackBarHarness)).getMessage(),
    undo: async () => {
      await (await everywhere.getHarness(MatSnackBarHarness)).dismissWithAction();
      await settle();
    },
    /** As it does by itself after some seconds. */
    closeMessage: async () => {
      TestBed.inject(MatSnackBar).dismiss();
      await settle();
    },
    leavePage: () => fixture.destroy(),
    /** What the page asks before it does something, or nothing. */
    question: () => page.querySelector('.question')?.textContent!.replace(/\s+/g, ' ').trim(),
  };
}

describe('the list of my Groups', () => {
  const FAMILY: MyGroup = { id: 'family', name: 'Família', people: 12, isOwner: true };
  const WORK: MyGroup = { id: 'work', name: 'Colegas', people: 1, isOwner: false };

  it('shows each one by name, with how many people it has, and leads to it', async () => {
    const { rows, page } = await open(MyGroups, (database) => (database.mine = [FAMILY, WORK]));
    expect(rows()).toEqual(['Colegas 1 pessoa', 'Família 12 pessoas · você cuida dele']);
    expect([...page.querySelectorAll('mat-nav-list a')].map((link) => link.getAttribute('href'))).toEqual(['/groups/work', '/groups/family']);
  });

  it('says what to do when there is none', async () => {
    const { page } = await open(MyGroups);
    expect(page.textContent).toContain('Você ainda não está em nenhum grupo.');
  });

  it('creates one, and opens it', async () => {
    const { tap, type, database, address } = await open(MyGroups);
    await tap('Criar grupo');
    await type('  Família   Souza ');
    await tap('Criar grupo');
    expect(database.asked).toEqual([['create', 'Família Souza']]);
    await vi.waitFor(() => expect(address()).toBe('/groups/new'));
  });

  it('asks for a name before creating one', async () => {
    const { tap, database, question, has } = await open(MyGroups);
    await tap('Criar grupo');
    await tap('Criar grupo');
    expect(question()).toContain('Digite um nome com até 40 caracteres');
    expect(database.asked).toEqual([]);
    await tap('Cancelar');
    expect(question()).toBeUndefined();
    expect(await has('Criar grupo')).toBe(true);
  });

  it('keeps the name when it did not work, and says when 20 Groups is the limit', async () => {
    const { tap, type, database, question, typed } = await open(MyGroups);
    await tap('Criar grupo');
    await type('Família');
    database.working = false;
    await tap('Criar grupo');
    expect(question()).toContain('Não deu para confirmar.');
    expect(await typed()).toBe('Família');
    database.working = true;
    database.created = { kind: 'too-many' };
    await tap('Criar grupo');
    expect(question()).toContain('Você já está em 20 grupos');
  });

  it('can try again when it did not open', async () => {
    const { database, tap, rows } = await open(MyGroups, (database) => Object.assign(database, { working: false, mine: [FAMILY] }));
    expect(rows()).toEqual([]);
    database.working = true;
    await tap('Tentar de novo');
    expect(rows()).toHaveLength(1);
  });

  it('is for later for a Pending User', async () => {
    const { page, has } = await open(MyGroups, undefined, { ...ANA, approval: 'pending' });
    expect(page.textContent).toContain('depois que sua entrada no app for aprovada');
    expect(await has('Criar grupo')).toBe(false);
  });

  it('is not for a Blocked User, who is not told why', async () => {
    const { page, has } = await open(MyGroups, undefined, { ...ANA, approval: 'blocked' });
    expect(page.textContent).toContain('Você não participa com as outras pessoas');
    expect(await has('Criar grupo')).toBe(false);
  });
});

describe('a Group', () => {
  const person = (displayName: string, filled = 0): Member => ({ id: displayName.toLowerCase(), displayName, photoUrl: null, filled });
  /** Bia runs it, so she is the first. */
  const biasGroup = (...others: Member[]): OpenGroup => ({ name: 'Família', people: [person('Bia', 24), ...others], invite: null });
  const mine = (...others: Member[]): OpenGroup => ({ name: 'Família', people: [person('Ana', 24), ...others], invite: 'first-link' });
  const openGroup = (group: OpenGroup | null, prepare: (database: FakeDatabase) => void = () => {}) =>
    open(GroupPage, (database) => prepare(Object.assign(database, { group })), ANA, { group: 'family' });

  it('shows first who has the most left, and then the complete Ballots', async () => {
    const { page, rows } = await openGroup(biasGroup(person('Ana', 18), person('Caio', 24), person('Duda'), person('Davi')));
    expect(page.querySelector('h1')!.textContent).toBe('Família');
    expect([...page.querySelectorAll('h2')].map((title) => title.textContent!.trim())).toEqual(['Falta preencher (3)', 'Cartela completa (2)']);
    expect(rows()).toEqual([
      'Davi 0 de 24 categorias',
      'Duda 0 de 24 categorias',
      'Ana (você) 18 de 24 categorias',
      'Bia 24 de 24 categorias · Cuida do grupo',
      'Caio 24 de 24 categorias',
    ]);
  });

  // People create Groups between the rehearsal and January 21.
  it('shows only who is in it before the Nominees come out', async () => {
    const { page, rows } = await open(GroupPage, (database) => (database.group = biasGroup(person('Ana'))), ANA, { group: 'family' }, 0);
    expect(page.querySelector('h2')).toBeNull();
    expect(rows()).toEqual(['Ana (você)', 'Bia Cuida do grupo']);
  });

  it('has the link and the options only for the Group Owner', async () => {
    const { has } = await openGroup(biasGroup(person('Ana')));
    expect(await has('Copiar link')).toBe(false);
    TestBed.resetTestingModule();
    const own = await openGroup(mine());
    expect(await own.has('Copiar link')).toBe(true);
  });

  it('says that it is gone, also to someone who was taken out', async () => {
    const { page } = await openGroup(null);
    expect(page.textContent).toContain('Este grupo não existe mais, ou você não está nele.');
  });

  it('is asked for only by Approved Users', async () => {
    const { page, database } = await open(GroupPage, undefined, { ...ANA, approval: 'pending' }, { group: 'family' });
    expect(database.asked).toEqual([]);
    expect(page.textContent).toContain('Este grupo não existe mais, ou você não está nele.');
  });

  it('can try again when it did not open', async () => {
    const { database, tap, rows } = await openGroup(biasGroup(), (database) => (database.working = false));
    expect(rows()).toEqual([]);
    database.working = true;
    await tap('Tentar de novo');
    expect(rows()).toHaveLength(1);
  });

  it('changes its name', async () => {
    const { choose, typed, type, tap, database, page, question } = await openGroup(mine());
    await choose('Opções do grupo', 'Mudar o nome');
    expect(await typed()).toBe('Família');
    await type('Família Souza');
    await tap('Salvar');
    expect(database.asked.at(-1)).toEqual(['rename', 'family', 'Família Souza']);
    expect(page.querySelector('h1')!.textContent).toBe('Família Souza');
    expect(question()).toBeUndefined();
  });

  it('replaces the link after asking, and copies the new one', async () => {
    const copied = vi.fn();
    const { choose, tap, database, page } = await openGroup(mine());
    TestBed.inject(Clipboard).copy = (text) => !copied(text);
    await tap('Copiar link');
    expect(copied).toHaveBeenLastCalledWith(`${location.origin}/invite/first-link`);
    await choose('Opções do grupo', 'Trocar o link');
    await tap('Cancelar');
    expect(database.asked).toHaveLength(1);
    await choose('Opções do grupo', 'Trocar o link');
    await tap('Trocar o link');
    expect(database.asked.at(-1)).toEqual(['replace-invite', 'family']);
    expect(page.textContent).toContain('Link trocado. O antigo não funciona mais.');
    await tap('Copiar link');
    expect(copied).toHaveBeenLastCalledWith(`${location.origin}/invite/second-link`);
  });

  it('takes someone out at once, and only tells the server when the message closes', async () => {
    const { tap, database, rows, message, closeMessage } = await openGroup(mine(person('Bia'), person('Caio')));
    await tap({ label: 'Tirar Bia do grupo' });
    expect(await message()).toBe('Você tirou Bia do grupo');
    expect(rows().join()).not.toContain('Bia');
    expect(database.asked).toHaveLength(1);
    await closeMessage();
    expect(database.asked.at(-1)).toEqual(['remove', 'family', 'bia']);
    expect(rows()).toEqual(['Caio 0 de 24 categorias', 'Ana (você) 24 de 24 categorias · Cuida do grupo']);
  });

  it('brings them back with "Desfazer", without the server ever knowing', async () => {
    const { tap, database, rows, undo } = await openGroup(mine(person('Bia')));
    await tap({ label: 'Tirar Bia do grupo' });
    await undo();
    expect(rows().join()).toContain('Bia');
    expect(database.asked).toHaveLength(1);
  });

  it('takes out several people one after the other, each with their own message', async () => {
    const { tap, database, rows, message, undo } = await openGroup(mine(person('Bia'), person('Caio')));
    await tap({ label: 'Tirar Bia do grupo' });
    await tap({ label: 'Tirar Caio do grupo' });
    expect(database.asked.at(-1)).toEqual(['remove', 'family', 'bia']);
    expect(await message()).toBe('Você tirou Caio do grupo');
    await undo();
    expect(rows().join()).toContain('Caio');
    expect(rows().join()).not.toContain('Bia');
    expect(database.asked).toHaveLength(2);
  });

  it('brings them back and says so when the server did not take them out', async () => {
    const { tap, database, rows, message, closeMessage } = await openGroup(mine(person('Bia')));
    await tap({ label: 'Tirar Bia do grupo' });
    database.working = false;
    await closeMessage();
    expect(await message()).toContain('Não deu para tirar Bia do grupo.');
    expect(rows().join()).toContain('Bia');
  });

  it('still takes them out when the person leaves the page before the message closes', async () => {
    const { tap, database, closeMessage, leavePage } = await openGroup(mine(person('Bia')));
    await tap({ label: 'Tirar Bia do grupo' });
    leavePage();
    await closeMessage();
    expect(database.asked.at(-1)).toEqual(['remove', 'family', 'bia']);
  });

  // Otherwise whoever was just taken out would still be there, and get the Group.
  it('finishes taking people out before the Group Owner leaves', async () => {
    const { tap, choose, question, database, address } = await openGroup(mine(person('Bia')));
    await tap({ label: 'Tirar Bia do grupo' });
    await choose('Opções do grupo', 'Sair do grupo');
    expect(question()).toContain('Só você está no grupo');
    await tap('Sair do grupo');
    expect(database.asked.slice(1)).toEqual([
      ['remove', 'family', 'bia'],
      ['leave', 'family'],
    ]);
    expect(address()).toBe('/groups');
  });

  it('does not let the Group Owner leave when someone could not be taken out', async () => {
    const { tap, choose, question, database, address, rows, message } = await openGroup(mine(person('Bia')));
    await tap({ label: 'Tirar Bia do grupo' });
    await choose('Opções do grupo', 'Sair do grupo');
    database.working = false;
    await tap('Sair do grupo');
    expect(address()).toBeUndefined();
    expect(rows().join()).toContain('Bia');
    expect(await message()).toContain('Não deu para tirar Bia do grupo.');
    // What it said about leaving is not true any more.
    expect(question()).toBeUndefined();
  });

  it('shows nothing of it to the next person who signs in on this phone', async () => {
    const { session, database, page, settle, has } = await openGroup(mine(person('Caio')));
    session.state.set({ kind: 'signed-out' });
    await settle();
    database.working = false;
    session.state.set({ ...ANA, id: 'bia', displayName: 'Bia' });
    await settle();
    expect(page.textContent).not.toContain('Família');
    expect(await has('Copiar link')).toBe(false);
    expect(await has('Tentar de novo')).toBe(true);
  });

  it('never brings an old link back, when the Group was being read while the link was replaced', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { database, settle, choose, tap } = await openGroup(mine(person('Bia')));
    const copied = vi.fn();
    TestBed.inject(Clipboard).copy = (text) => !copied(text);
    let answer = (_: OpenGroup) => {};
    database.openGroup = () => new Promise((resolve) => (answer = resolve));
    vi.advanceTimersByTime(70_000);
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    await choose('Opções do grupo', 'Trocar o link');
    await tap('Trocar o link');
    answer(mine(person('Bia')));
    await settle();
    await tap('Copiar link');
    expect(copied).toHaveBeenLastCalledWith(`${location.origin}/invite/second-link`);
    vi.useRealTimers();
  });

  it('never offers to take out the Group Owner, and offers nothing to the others', async () => {
    const { page } = await openGroup(mine(person('Bia')));
    expect(page.querySelector('[aria-label="Tirar Ana do grupo"]')).toBeNull();
    TestBed.resetTestingModule();
    const others = await openGroup(biasGroup(person('Ana'), person('Caio')));
    expect(others.page.querySelector('[aria-label^="Tirar"]')).toBeNull();
  });

  it('keeps the question open when it did not work', async () => {
    const { choose, tap, database, question } = await openGroup(mine());
    database.working = false;
    await choose('Opções do grupo', 'Trocar o link');
    await tap('Trocar o link');
    expect(question()).toContain('Não deu para confirmar.');
    database.working = true;
    await tap('Trocar o link');
    expect(question()).toBeUndefined();
  });

  it.each([
    ['someone who does not run it', biasGroup(person('Ana')), 'Para voltar, você vai precisar de um convite.'],
    ['the Group Owner, with who comes next', mine(person('Caio'), person('Bia')), 'há mais tempo, Caio, com um link novo'],
    ['the last person in it', mine(), 'Só você está no grupo, então ele é apagado.'],
  ])('says what leaving does to %s, and goes back to the list', async (_, group, text) => {
    const { choose, tap, question, database, address } = await openGroup(group);
    await choose('Opções do grupo', 'Sair do grupo');
    expect(question()).toContain(text);
    await tap('Sair do grupo');
    expect(database.asked.at(-1)).toEqual(['leave', 'family']);
    expect(address()).toBe('/groups');
  });

  it('stops offering the link while it is full', async () => {
    const { page, has } = await openGroup(mine(...Array.from({ length: 199 }, (_, index) => person(`P${index}`))));
    expect(page.textContent).toContain('O grupo já tem 200 pessoas.');
    expect(await has('Copiar link')).toBe(false);
  });

  it('is read again when the person comes back after a minute, and not before', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { database, settle, rows, tap, undo } = await openGroup(mine(person('Bia')));
    const comeBack = async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await settle();
    };
    database.group = mine(person('Bia', 24));
    vi.advanceTimersByTime(50_000);
    await comeBack();
    expect(database.asked).toHaveLength(1);
    vi.advanceTimersByTime(20_000);
    await comeBack();
    expect(database.asked).toHaveLength(2);
    expect(rows().join()).toContain('Bia 24 de 24');
    // Not even someone who is on the way out.
    await tap({ label: 'Tirar Bia do grupo' });
    vi.advanceTimersByTime(70_000);
    await comeBack();
    expect(rows()).toHaveLength(1);
    await undo();
    // Without a connection, what is on the screen stays there.
    database.working = false;
    vi.advanceTimersByTime(70_000);
    await comeBack();
    expect(rows()).toHaveLength(2);
    vi.useRealTimers();
  });
});

describe('an invite', () => {
  const openInvite = (invitation: Invitation, state: SessionState = ANA, prepare: (database: FakeDatabase) => void = () => {}) =>
    open(InvitePage, (database) => prepare(Object.assign(database, { invitation })), state, { token: 'the-link' });
  const WAITING = { ...ANA, approval: 'pending' } satisfies SessionState;

  it('shows an Approved User the Group and who runs it, and lets them in with one tap', async () => {
    const { page, tap, database, address } = await openInvite({ kind: 'open', name: 'Família', owner: 'Bia' });
    expect(page.querySelector('h1')!.textContent).toBe('Família');
    expect(page.textContent).toContain('Quem cuida do grupo: Bia');
    expect(page.textContent).toContain('Suas escolhas elas só veem depois que os palpites fecham.');
    expect(database.asked).toEqual([['open-invite', 'the-link']]);
    await tap('Entrar no grupo');
    expect(database.asked.at(-1)).toEqual(['join', 'the-link']);
    expect(address()).toBe('/groups/family');
  });

  it('takes someone who is already in the Group to it', async () => {
    const { address } = await openInvite({ kind: 'member', name: 'Família', group: 'family' });
    expect(address()).toBe('/groups/family');
  });

  it('shows a Pending User only the name, and says that it is saved', async () => {
    const { page, has, session } = await openInvite({ kind: 'waiting', name: 'Família' }, WAITING);
    expect(page.querySelector('h1')!.textContent).toBe('Família');
    expect(page.textContent).toContain('Convite guardado.');
    expect(page.textContent).not.toContain('Quem cuida');
    expect(await has('Entrar no grupo')).toBe(false);
    // So that the Ballot also says that it is saved.
    expect(session.lookAgain).toHaveBeenCalled();
  });

  it('opens by itself once the Pending User is approved', async () => {
    const { session, database, settle, address } = await openInvite({ kind: 'waiting', name: 'Família' }, WAITING);
    database.invitation = { kind: 'member', name: 'Família', group: 'family' };
    session.state.set(ANA);
    await settle();
    expect(address()).toBe('/groups/family');
  });

  it('shows nothing of it to the next person who signs in on this phone', async () => {
    const { session, database, page, settle } = await openInvite({ kind: 'open', name: 'Família', owner: 'Bia' });
    session.state.set({ kind: 'signed-out' });
    await settle();
    database.working = false;
    session.state.set({ ...ANA, id: 'caio', displayName: 'Caio' });
    await settle();
    expect(page.textContent).not.toContain('Família');
    expect(page.textContent).toContain('Não deu para confirmar.');
  });

  it('is asked for only once while the person comes and goes', async () => {
    const { session, database, settle } = await openInvite({ kind: 'waiting', name: 'Família' }, WAITING);
    session.state.set({ ...WAITING });
    await settle();
    expect(database.asked).toHaveLength(1);
  });

  it('shows nothing to a Blocked User, and does not ask for it', async () => {
    const { page, database } = await openInvite({ kind: 'open', name: 'Família', owner: 'Bia' }, { ...ANA, approval: 'blocked' });
    expect(page.textContent).toContain('Você não participa com as outras pessoas');
    expect(database.asked).toEqual([]);
  });

  it.each([
    ['the link was replaced', { kind: 'ended' }, 'Este convite não funciona mais.'],
    ['the Group is full', { kind: 'full', name: 'Família', owner: 'Bia' }, 'Este grupo já tem 200 pessoas'],
  ] as [string, Invitation, string][])('says when %s', async (_, invitation, text) => {
    const { page, has } = await openInvite(invitation);
    expect(page.textContent).toContain(text);
    expect(await has('Entrar no grupo')).toBe(false);
  });

  it.each([
    ['the link was replaced a moment ago', { kind: 'ended' }, 'Este convite não funciona mais.'],
    ['the last place was just taken', { kind: 'full' }, 'Este grupo já tem 200 pessoas'],
    ['they are in 20 Groups already', { kind: 'too-many' }, 'Você já está em 20 grupos'],
  ] as [string, Joined, string][])('does not let them in when %s, and says so', async (_, joined, text) => {
    const { page, tap, address } = await openInvite({ kind: 'open', name: 'Família', owner: 'Bia' }, ANA, (database) => (database.joined = joined));
    await tap('Entrar no grupo');
    expect(page.textContent).toContain(text);
    expect(address()).toBeUndefined();
  });

  it('can try again when it did not open', async () => {
    const { database, tap, page } = await openInvite({ kind: 'open', name: 'Família', owner: 'Bia' }, ANA, (database) => (database.working = false));
    expect(page.querySelector('h1')).toBeNull();
    database.working = true;
    await tap('Tentar de novo');
    expect(page.querySelector('h1')!.textContent).toBe('Família');
  });

  it('asks someone who is not signed in to sign in first, and shows nothing of the Group', async () => {
    const { page, database } = await openInvite({ kind: 'open', name: 'Família', owner: 'Bia' }, { kind: 'signed-out' });
    expect(page.textContent).toContain('Você recebeu um convite');
    expect(page.textContent).toContain('Fazer login com o Google');
    expect(page.textContent).not.toContain('Família');
    expect(database.asked).toEqual([]);
  });

  it('is still there while they join', async () => {
    const { page } = await openInvite({ kind: 'ended' }, { kind: 'joining', account: { id: 'ana', googleName: 'Ana', photoUrl: null } });
    expect(page.textContent).toContain('Termine de entrar no app para ver qual.');
    expect(page.textContent).toContain('Aceitar e participar');
  });
});
