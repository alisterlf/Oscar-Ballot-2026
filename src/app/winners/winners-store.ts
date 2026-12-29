import { computed, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import { Backend } from '../backend/backend';
import type { EditionNow } from '../backend/firebase-backend';
import { BallotStore } from '../ballot/ballot-store';
import { EDITION } from '../ballot/edition';
import { lockOf } from '../ballot/lock';
import { readSetting, saveSetting } from '../device/device-storage';
import { LanguageService } from '../language/language-service';
import { namesOf } from '../nominees/nominee-names';
import { Session } from '../session/session';
import { sameWinners, winnersOf } from './sent';

/** How long someone has to undo a Winner. Until then it is only on this phone. */
const TIME_TO_UNDO = 8000;
/** The timer is later than this only when the phone slept, or the app was put away. */
const TOO_LATE = 2000;
/** What is not known to be out, on this device. It is only here to say so when the app opens again, never to send it. */
const PENDING = `winners.${EDITION}`;

/** All the Winners of one Category from now on. None takes them back. */
export interface Entry {
  category: string;
  winners: string[];
}

export type Problem = 'interrupted' | 'offline' | 'before-lock' | 'not-allowed' | 'failed' | 'not-counted';

export interface Pending extends Entry {
  state: 'waiting' | 'sending' | Problem;
  /** When it goes out, while it is waiting. */
  at: number;
}

/** The Winners of the Edition, and the ones that are still on this phone. The 8 seconds go on while other screens are open. */
@Injectable({ providedIn: 'root' })
export class WinnersStore {
  private readonly backend = inject(Backend);
  private readonly session = inject(Session);
  private readonly ballot = inject(BallotStore);
  private readonly language = inject(LanguageService).current;
  private readonly window = inject(DOCUMENT).defaultView!;
  private timer?: number;
  /** The last thing sent in each Category. The next one waits for its answer, or the older one could arrive last. */
  private readonly onTheWay = new Map<string, Promise<unknown>>();

  private readonly found = signal<EditionNow | null>(null);
  readonly edition = this.found.asReadonly();
  private readonly failed = signal(false);
  private readonly attempts = signal(0);

  /** Null for whoever cannot enter Winners. The server checks it again. */
  readonly role = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' ? state.role : null;
  });
  readonly status = computed(() => {
    if (this.ballot.status() === 'failed' || this.failed()) return 'failed';
    return this.ballot.status() === 'open' && this.found() ? 'open' : 'loading';
  });
  /** Null when nobody has entered the time of the Ceremony. */
  readonly lock = computed(() => {
    const ceremony = this.found()?.ceremony;
    return ceremony ? lockOf(ceremony) : null;
  });
  readonly isLocked = computed(() => {
    const lock = this.lock();
    return lock !== null && lock <= this.ballot.now();
  });

  private readonly entries = signal(leftBehind());
  private readonly now = signal(Date.now());
  readonly waiting = computed(() => this.entries().find(({ state }) => state === 'waiting') ?? null);
  readonly secondsLeft = computed(() => Math.max(0, ((this.waiting()?.at ?? 0) - this.now()) / 1000));
  readonly sending = computed(() => this.entries().find(({ state }) => state === 'sending') ?? null);
  /** The first one that did not go out, or that this phone cannot tell about. */
  readonly problem = computed(() => {
    for (const { category, winners, state } of this.entries()) if (state !== 'waiting' && state !== 'sending') return { category, winners, why: state };
    return null;
  });

  /** Each with its Nominees, without the Withdrawn ones, and the Winners it has now. */
  readonly categories = computed(() =>
    this.ballot.categories().map(({ id, name, nominates, nominees }) => ({
      id,
      name: name[this.language()],
      nominees: nominees
        .filter(({ withdrawn }) => !withdrawn)
        .map((nominee) => ({ id: nominee.id, ...namesOf(nominates, nominee, this.ballot.films().get(nominee.film)!, this.language(), this.ballot.images()) })),
      winners: this.winnersOf(id),
      pending: this.pendingIn(id),
    })),
  );

  constructor() {
    this.window.addEventListener('offline', () => this.stop('offline'));
    // Only these few people follow the Edition all the time, also while live updates are off for players.
    effect((onCleanup) => {
      this.attempts();
      if (this.role()) onCleanup(this.watch());
    });
  }

  retry(): void {
    if (this.ballot.status() === 'failed') this.ballot.retry();
    this.attempts.update((count) => count + 1);
  }

  private watch(): () => void {
    let stopped = false;
    let stop = () => {};
    this.failed.set(false);
    this.backend
      .open()
      .then((backend) => {
        if (stopped) return;
        stop = backend.watchEdition(
          EDITION,
          (now) => {
            this.found.set(now);
            this.settle();
          },
          () => this.failed.set(true),
        );
      })
      .catch(() => this.failed.set(true));
    return () => {
      stopped = true;
      stop();
    };
  }

  private winnersOf = (category: string) => winnersOf(category, this.found()?.announcements ?? []);

  /** What this phone is about to send in a Category. */
  private pendingIn = (category: string) => this.entries().find((entry) => entry.category === category && (entry.state === 'waiting' || entry.state === 'sending')) ?? null;

  /** The one before it goes out at once. */
  enter({ category, winners }: Entry): void {
    const before = this.waiting();
    if (before && before.category !== category) this.send(before);
    this.drop(category);
    if (sameWinners(this.winnersOf(category), winners)) return;
    this.now.set(Date.now());
    this.put({ category, winners, state: 'waiting', at: Date.now() + TIME_TO_UNDO });
    this.timer ??= this.window.setInterval(() => this.tick(), 200);
    if (!this.window.navigator.onLine) this.stop('offline');
  }

  undo(): void {
    const waiting = this.waiting();
    if (waiting) this.drop(waiting.category);
  }

  sendNow(): void {
    const waiting = this.waiting();
    if (waiting) this.send(waiting);
  }

  /** What is already out only needs its points. The rest gets another 8 seconds. */
  tryAgain({ category, winners, why }: Entry & { why: Problem }): void {
    if (why === 'not-counted') this.send({ category, winners, state: 'sending', at: 0 });
    else this.enter({ category, winners });
  }

  /** Forgets something that did not go out. */
  drop(category: string): void {
    this.change((entries) => entries.filter((entry) => entry.category !== category));
  }

  async saveLiveUpdates(liveUpdates: boolean): Promise<void> {
    await (await this.backend.open()).saveLiveUpdates(EDITION, liveUpdates);
  }

  private tick(): void {
    this.now.set(Date.now());
    const waiting = this.waiting();
    if (!waiting) {
      this.window.clearInterval(this.timer);
      this.timer = undefined;
    } else if (Date.now() > waiting.at + TOO_LATE) this.stop('interrupted');
    else if (Date.now() >= waiting.at) this.send(waiting);
  }

  /** From here on it never goes out by itself. */
  private stop(why: Problem): void {
    const waiting = this.waiting();
    if (waiting) this.put({ ...waiting, state: why });
  }

  private async send({ category, winners }: Pending): Promise<void> {
    const sending: Pending = { category, winners, state: 'sending', at: 0 };
    this.put(sending);
    const answering = Promise.all([this.backend.open(), this.onTheWay.get(category)])
      .then(([backend]) => backend.enterWinners(EDITION, category, winners))
      .catch(() => 'failed' as const);
    this.onTheWay.set(category, answering);
    const answer = await answering;
    // Something newer may have been entered in the same Category in the meantime.
    if (!this.entries().includes(sending)) return;
    if (answer === 'saved') this.drop(category);
    else this.put({ ...sending, state: answer });
    this.settle();
  }

  /** Looks for what turned out to be out after all: someone else entered it, or only the answer was lost. */
  private settle(): void {
    if (!this.found()) return;
    this.change((entries) =>
      entries.flatMap((entry): Pending[] => {
        if (entry.state === 'waiting' || entry.state === 'sending') return [entry];
        const isOut = sameWinners(this.winnersOf(entry.category), entry.winners);
        // Without the answer, the points may still be the ones from before.
        if (entry.state === 'failed' && isOut) return [{ ...entry, state: 'not-counted' }];
        return isOut === (entry.state === 'not-counted') ? [entry] : [];
      }),
    );
  }

  private put(entry: Pending): void {
    this.change((entries) => [...entries.filter(({ category }) => category !== entry.category), entry]);
  }

  private change(changed: (entries: Pending[]) => Pending[]): void {
    this.entries.update(changed);
    const entries = this.entries();
    saveSetting(PENDING, entries.length ? JSON.stringify(entries) : null);
  }
}

/** From the last time the app was open. What was waiting never went out, and what was on its way may have. */
function leftBehind(): Pending[] {
  const saved: Pending[] = JSON.parse(readSetting(PENDING) ?? '[]');
  return saved.map((entry) => ({ ...entry, state: entry.state === 'waiting' ? 'interrupted' : entry.state === 'sending' ? 'failed' : entry.state }));
}
