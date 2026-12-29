import { signal } from '@angular/core';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { MatSelectionListHarness } from '@angular/material/list/testing';
import { MatTabNavBarHarness } from '@angular/material/tabs/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import portuguese from '../../../public/i18n/pt-BR.json';
import { Backend } from '../backend/backend';
import { LanguageService } from '../language/language-service';
import { Session, SessionState } from '../session/session';
import type { Approval, Decision, Person } from './person';
import { PeoplePage } from './people-page';

const person = (displayName: string, changes: Partial<Person> = {}): Person => ({
  id: displayName.toLowerCase(),
  displayName,
  photoUrl: null,
  email: `${displayName.toLowerCase()}@example.com`,
  joinedAt: new Date('2027-01-02T15:00:00Z'),
  filled: 0,
  invite: null,
  ...changes,
});

/** Stands in for the database and the server. */
class FakeDatabase {
  people: Record<Approval, Person[]> = { pending: [], approved: [], blocked: [] };
  received: [string[], Decision][] = [];
  working = true;
  answer: Promise<void> = Promise.resolve();

  open = async () => this;
  read: Approval[] = [];
  readPeople = async (approval: Approval) => {
    this.read.push(approval);
    if (!this.working) throw new Error('offline');
    return this.people[approval];
  };
  decideAboutPeople = async (ids: string[], decision: Decision) => {
    await this.answer;
    if (!this.working) throw new Error('offline');
    this.received.push([ids, decision]);
    const all = Object.values(this.people).flat();
    for (const list of Object.values(this.people)) list.splice(0, list.length, ...list.filter(({ id }) => !ids.includes(id)));
    this.people[decision === 'block' ? 'blocked' : 'approved'].push(...all.filter(({ id }) => ids.includes(id)));
  };
}

async function open(people: Partial<FakeDatabase['people']>, state: Partial<SessionState> = {}) {
  const database = new FakeDatabase();
  Object.assign(database.people, people);
  const admin: SessionState = { kind: 'joined', id: 'admin', displayName: 'Admin', photoUrl: null, approval: 'approved', role: 'admin' };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideTranslateService(),
      { provide: Backend, useValue: database },
      { provide: Session, useValue: { state: signal({ ...admin, ...state }), start: async () => {} } },
      { provide: LanguageService, useValue: { current: signal('pt-BR') } },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('pt-BR', portuguese);
  translate.use('pt-BR');
  const fixture = TestBed.createComponent(PeoplePage);
  await fixture.whenStable();
  const screen = TestbedHarnessEnvironment.loader(fixture);
  const everywhere = TestbedHarnessEnvironment.documentRootLoader(fixture);
  return {
    database,
    page: fixture.nativeElement as HTMLElement,
    rows: async () => Promise.all((await (await screen.getHarness(MatSelectionListHarness)).getItems()).map((row) => row.getFullText())),
    choose: async (text: string | RegExp) => {
      for (const row of await (await screen.getHarness(MatSelectionListHarness)).getItems({ fullText: text })) await row.select();
    },
    chooseAll: async () => (await screen.getHarness(MatCheckboxHarness)).check(),
    chooseNobody: async () => (await screen.getHarness(MatCheckboxHarness)).uncheck(),
    tab: async (label: RegExp) => (await screen.getHarness(MatTabNavBarHarness)).clickLink({ label }),
    /** What the page asks before it blocks, or nothing. */
    question: () => (fixture.nativeElement as HTMLElement).querySelector('.question')?.textContent!.replace(/\s+/g, ' ').trim(),
    tap: async (text: string | RegExp) => (await everywhere.getAllHarnesses(MatButtonHarness.with({ text }))).at(-1)!.click(),
  };
}

describe("the Admin's list of people", () => {
  it('shows who is waiting, the first to join on top', async () => {
    const { rows, page } = await open({
      pending: [person('Caio', { joinedAt: new Date('2027-01-05T15:00:00Z'), filled: 1 }), person('Bia', { filled: 12, invite: 'Família Souza' })],
    });
    const [bia, caio] = await rows();
    expect(bia).toContain('Bia');
    expect(bia).toContain('bia@example.com');
    expect(bia).toContain('Cadastro em 2 de jan. de 2027');
    expect(bia).toContain('12 categorias preenchidas');
    expect(bia).toContain('Convite: Família Souza');
    expect(caio).toContain('1 categoria preenchida');
    expect(caio).not.toContain('Convite');
    expect(page.textContent).toContain('Esperando (2)');
  });

  it('lets several people in at once', async () => {
    const { choose, tap, rows, database, page, tab } = await open({ pending: [person('Bia'), person('Caio'), person('Duda')] });
    await choose(/Bia|Duda/);
    await tap('Aprovar (2)');
    expect(database.received).toEqual([[['bia', 'duda'], 'approve']]);
    expect(await rows()).toHaveLength(1);
    expect(page.textContent).toContain('Esperando (1)');
    await tab(/Aprovadas/);
    expect(await rows()).toHaveLength(2);
  });

  it('can choose everyone with one tap', async () => {
    const { page, chooseAll, tap, database } = await open({ pending: [person('Bia'), person('Caio')] });
    await chooseAll();
    await tap('Aprovar (2)');
    expect(database.received).toEqual([[['bia', 'caio'], 'approve']]);
    expect(page.textContent).toContain('Ninguém por aqui');
  });

  it('leads to the Ballot of the one person who is chosen', async () => {
    const { page, choose, chooseAll } = await open({ pending: [person('Bia'), person('Caio')] });
    const link = () => [...page.querySelectorAll('.actions a')].find((one) => one.textContent!.includes('Ver cartela'))!.getAttribute('href');
    await vi.waitFor(() => expect(link()).toBeNull());
    await choose(/Caio/);
    expect(link()).toBe('/ballots/caio');
    await chooseAll();
    expect(link()).toBeNull();
  });

  it('opens again in the same tab after going back from a Ballot', async () => {
    const { tab } = await open({ approved: [person('Bia')] });
    await tab(/Aprovadas/);
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/?tab=approved'));
    const again = TestBed.createComponent(PeoplePage);
    await again.whenStable();
    await vi.waitFor(() => expect((again.nativeElement as HTMLElement).textContent).toContain('bia@example.com'));
  });

  it('asks inside the page before blocking', async () => {
    const { choose, tap, question, database, rows } = await open({ pending: [person('Bia'), person('Caio')] });
    await choose(/Bia/);
    await tap('Bloquear');
    expect(question()).toContain('Bloquear Bia?');
    expect(question()).toContain('Você pode desbloquear depois.');
    await tap('Cancelar');
    expect(question()).toBeUndefined();
    expect(database.received).toEqual([]);
    await tap('Bloquear');
    await tap('Bloquear');
    expect(database.received).toEqual([[['bia'], 'block']]);
    expect(question()).toBeUndefined();
    expect(await rows()).toHaveLength(1);
  });

  it('says next to the button when blocking did not work, and can try again', async () => {
    const { choose, tap, question, database, page } = await open({ pending: [person('Bia')] });
    database.working = false;
    await choose(/Bia/);
    await tap('Bloquear');
    await tap('Bloquear');
    expect(question()).toContain('Não deu para confirmar.');
    expect(page.textContent!.match(/Não deu para confirmar/g)).toHaveLength(1);
    database.working = true;
    await tap('Bloquear');
    expect(question()).toBeUndefined();
    expect(page.textContent).not.toContain('Não deu para confirmar.');
    expect(database.received).toEqual([[['bia'], 'block']]);
  });

  it('asks about whoever is chosen, and stops asking when nobody is', async () => {
    const { choose, chooseAll, chooseNobody, tap, question } = await open({ pending: [person('Bia'), person('Caio')] });
    await choose(/Bia/);
    await tap('Bloquear');
    await chooseAll();
    expect(question()).toContain('Bloquear 2 pessoas?');
    await chooseNobody();
    expect(question()).toBeUndefined();
    await choose(/Bia/);
    expect(question()).toBeUndefined();
  });

  it('stops asking when the Admin opens another tab', async () => {
    const { choose, tap, tab, question } = await open({ pending: [person('Bia')], approved: [person('Caio')] });
    await choose(/Bia/);
    await tap('Bloquear');
    await tab(/Aprovadas/);
    await choose(/Caio/);
    expect(question()).toBeUndefined();
  });

  it('stops asking when the Admin approves them instead, even if that does not work', async () => {
    const { choose, tap, question, database, page } = await open({ pending: [person('Bia')] });
    database.working = false;
    await choose(/Bia/);
    await tap('Bloquear');
    await tap('Aprovar (1)');
    expect(question()).toBeUndefined();
    expect(page.textContent).toContain('Não deu para confirmar.');
  });

  it('brings back someone who was blocked', async () => {
    const { tab, choose, tap, database } = await open({ blocked: [person('Bia')] });
    await tab(/Bloqueadas/);
    await choose(/Bia/);
    await tap('Desbloquear (1)');
    expect(database.received).toEqual([[['bia'], 'unblock']]);
  });

  it('never offers to block the Admin', async () => {
    const { tab, rows } = await open({ approved: [person('Admin'), person('Bia')] });
    await tab(/Aprovadas/);
    expect((await rows()).map((row) => row.includes('bia@'))).toEqual([true]);
  });

  it('says when it did not work, and keeps who was chosen', async () => {
    const { choose, tap, database, page } = await open({ pending: [person('Bia')] });
    database.working = false;
    await choose(/Bia/);
    await tap('Aprovar (1)');
    expect(page.textContent).toContain('Não deu para confirmar.');
    database.working = true;
    await tap('Aprovar (1)');
    expect(page.textContent).not.toContain('Não deu para confirmar.');
    expect(database.received).toEqual([[['bia'], 'approve']]);
  });

  it('shows where people went, even when the Admin changes tabs before the answer', async () => {
    const { choose, tap, tab, database, rows, page } = await open({ pending: [person('Bia'), person('Caio')] });
    let answer = () => {};
    database.answer = new Promise((resolve) => (answer = resolve));
    await choose(/Bia/);
    page.querySelectorAll<HTMLButtonElement>('.actions button')[1].click();
    page.querySelectorAll<HTMLButtonElement>('nav button')[1].click();
    answer();
    await vi.waitFor(() => expect(database.received).toHaveLength(1));
    expect((await rows()).join()).toContain('Bia');
    await tab(/Esperando/);
    expect((await rows()).join()).not.toContain('Bia');
    expect(await rows()).toHaveLength(1);
  });

  it('can try again when the list did not open, also by tapping the same tab', async () => {
    const { tab, tap, database, page, rows } = await open({ approved: [person('Bia')] });
    database.working = false;
    await tab(/Aprovadas/);
    expect(page.textContent).toContain('Tentar de novo');
    await tab(/Aprovadas/);
    expect(page.textContent).toContain('Tentar de novo');
    database.working = true;
    await tap('Tentar de novo');
    expect(await rows()).toHaveLength(1);
  });

  it('asks for nobody when anyone else opens it', async () => {
    const { database, page } = await open({ pending: [person('Bia')] }, { role: 'scorekeeper' });
    expect(database.read).toEqual([]);
    expect(page.querySelector('nav')).toBeNull();
  });
});
