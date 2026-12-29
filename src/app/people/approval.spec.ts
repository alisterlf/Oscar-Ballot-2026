import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import portuguese from '../../../public/i18n/pt-BR.json';
import { Backend } from '../backend/backend';
import type { Account, Profile } from '../backend/firebase-backend';
import { LanguageService } from '../language/language-service';
import { Session } from '../session/session';
import { Join } from '../start/join';
import { ApprovalNotice } from './approval-notice';

const ANA: Account = { id: 'ana', googleName: 'Ana', photoUrl: null };

/** Stands in for the sign-in, the database and the server. */
class FakeBackend {
  profile: Profile | null = { displayName: 'Ana', photoUrl: null, language: 'pt-BR', approval: 'pending', role: null, hasEmail: true };
  answer: 'joined' | 'full' = 'joined';
  joins: object[] = [];
  /** What another phone saved after this one looked. */
  saved?: Profile;
  wait: Promise<void> = Promise.resolve();
  account: Account | null = ANA;

  open = async () => this;
  changed: (account: Account | null) => void = () => {};
  watchAccount = (changed: (account: Account | null) => void) => {
    this.changed = changed;
    changed(this.account);
  };
  readProfile = async () => this.profile && { ...this.profile };
  join = async ({ displayName, language }: Profile) => {
    this.joins.push({ displayName, language });
    await this.wait;
    // As the server does, it keeps the Profile of someone who already joined.
    if (this.answer === 'joined') this.profile ??= this.saved ?? { displayName, language, photoUrl: null, approval: 'pending', role: null, hasEmail: true };
    return this.answer;
  };
}

async function open(change: (backend: FakeBackend) => void = () => {}, seesBallot = true) {
  const backend = new FakeBackend();
  change(backend);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideTranslateService(),
      { provide: Backend, useValue: backend },
      { provide: LanguageService, useValue: { current: signal('pt-BR'), choose: async () => {} } },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('pt-BR', portuguese);
  translate.use('pt-BR');
  const session = TestBed.inject(Session);
  await session.start();
  await vi.waitFor(() => expect(session.state().kind).not.toBe('loading'));
  const fixture = TestBed.createComponent(ApprovalNotice);
  if (seesBallot) await fixture.whenStable();
  const page: HTMLElement = fixture.nativeElement;
  return { backend, session, page, text: () => page.textContent!.trim(), settle: () => fixture.whenStable() };
}

/** As when the person comes back to an app that was left open. */
const comeBack = () => document.dispatchEvent(new Event('visibilitychange'));

beforeEach(() => localStorage.clear());

describe('where a person stands with the Admin', () => {
  it('says that they are waiting', async () => {
    const { text } = await open();
    expect(text()).toContain('Esperando aprovação');
  });

  it('welcomes them once, when they come back after the approval', async () => {
    const { backend, page, text, settle } = await open();
    backend.profile!.approval = 'approved';
    comeBack();
    await vi.waitFor(() => expect(text()).toContain('Sua entrada foi aprovada'));
    page.querySelector('button')!.click();
    await settle();
    expect(text()).toBe('');

    TestBed.resetTestingModule();
    const again = await open((backend) => (backend.profile!.approval = 'approved'));
    expect(again.text()).toBe('');
  });

  it('says nothing to someone who never saw that they were waiting, as on a second phone', async () => {
    const { text } = await open((backend) => (backend.profile!.approval = 'approved'));
    expect(text()).toBe('');
  });

  it('says which invites to Groups are saved while they wait', async () => {
    const { text } = await open(
      (backend) =>
        (backend.profile!.invites = [
          { groupName: 'Família', token: 'abc' },
          { groupName: 'Trabalho', token: 'def' },
        ]),
    );
    expect(text()).toContain('Convite guardado: Família');
    expect(text()).toContain('Convite guardado: Trabalho');
  });

  it('says with the welcome which invites did not work, and why', async () => {
    const { backend, text } = await open((backend) => (backend.profile!.invites = [{ groupName: 'Família', token: 'abc' }]));
    backend.profile!.approval = 'approved';
    backend.profile!.invites = [
      { groupName: 'Família', problem: 'ended' },
      { groupName: 'Trabalho', problem: 'full' },
    ];
    comeBack();
    await vi.waitFor(() => expect(text()).toContain('Sua entrada foi aprovada'));
    expect(text()).toContain('Você não entrou no grupo Família, porque o convite não funciona mais.');
    expect(text()).toContain('Você não entrou no grupo Trabalho, porque ele já tem 200 pessoas.');
  });

  // The invite tells them to wait, and they can close the app right there.
  it('welcomes also someone who never opened the Ballot while they waited', async () => {
    await open(undefined, false);
    TestBed.resetTestingModule();
    const { text } = await open((backend) => (backend.profile!.approval = 'approved'));
    expect(text()).toContain('Sua entrada foi aprovada');
  });

  it('says once which invites did not work, also on a phone where they never waited', async () => {
    const approved = (backend: FakeBackend) => Object.assign(backend.profile!, { approval: 'approved', invites: [{ groupName: 'Família', problem: 'full' }] });
    const { page, text, settle } = await open(approved);
    expect(text()).toContain('Você não entrou no grupo Família, porque ele já tem 200 pessoas.');
    page.querySelector('button')!.click();
    await settle();
    expect(text()).toBe('');
    TestBed.resetTestingModule();
    expect((await open(approved)).text()).toBe('');
  });

  it('can be closed even where the browser keeps nothing', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { page, text, settle } = await open((backend) => Object.assign(backend.profile!, { approval: 'approved', invites: [{ groupName: 'Família', problem: 'full' }] }));
    page.querySelector('button')!.click();
    await settle();
    expect(text()).toBe('');
    vi.restoreAllMocks();
  });

  it('tells a Blocked User without a reason', async () => {
    const { text } = await open((backend) => (backend.profile!.approval = 'blocked'));
    expect(text()).toContain('Você não participa com as outras pessoas');
    expect(text()).not.toMatch(/bloque/i);
  });

  it('keeps what it knew when it comes back without a connection', async () => {
    const { backend, session } = await open((backend) => (backend.profile!.approval = 'approved'));
    backend.readProfile = () => Promise.reject(new Error('offline'));
    comeBack();
    await Promise.resolve();
    expect(session.state()).toMatchObject({ kind: 'joined', approval: 'approved' });
  });
});

describe('joining', () => {
  it('tells the 51st person waiting to try later', async () => {
    const { backend, session } = await open((backend) => {
      backend.profile = null;
      backend.answer = 'full';
    });
    const fixture = TestBed.createComponent(Join);
    fixture.componentRef.setInput('account', ANA);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    page.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await vi.waitFor(() => expect(page.textContent).toContain('Já tem muita gente esperando aprovação'));
    expect(session.state().kind).toBe('joining');

    backend.answer = 'joined';
    page.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await vi.waitFor(() => expect(session.state()).toMatchObject({ kind: 'joined', approval: 'pending', role: null }));
  });

  it('shows what is saved, when the person had already joined on another phone', async () => {
    const { session } = await open((backend) => {
      backend.profile = null;
      backend.saved = { displayName: 'Ana Souza', photoUrl: null, language: 'pt-BR', approval: 'approved', role: null, hasEmail: true };
    });
    await session.join('Aninha');
    expect(session.state()).toMatchObject({ kind: 'joined', displayName: 'Ana Souza', approval: 'approved' });
  });

  it('stays signed out when the answer comes after the person left', async () => {
    let answer = () => {};
    const { backend, session } = await open((backend) => {
      backend.profile = null;
      backend.wait = new Promise((resolve) => (answer = resolve));
    });
    const joining = session.join('Ana');
    await vi.waitFor(() => expect(backend.joins).toHaveLength(1));
    backend.changed(null);
    answer();
    await joining;
    expect(session.state().kind).toBe('signed-out');
  });

  it('adds the email of someone who joined with the app before this one, only once', async () => {
    const { backend } = await open((backend) => (backend.profile!.hasEmail = false));
    expect(backend.joins).toEqual([{ displayName: 'Ana', language: 'pt-BR' }]);
  });

  it('asks nothing of the server when the email is there', async () => {
    const { backend } = await open();
    expect(backend.joins).toEqual([]);
  });
});
