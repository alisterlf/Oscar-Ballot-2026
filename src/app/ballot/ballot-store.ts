import { computed, DestroyRef, DOCUMENT, inject, Injectable, linkedSignal, resource, signal } from '@angular/core';
import { Backend } from '../backend/backend';
import type { NomineeList } from '../nominees/nominee-list';
import type { Images } from '../posters/images';
import { Session } from '../session/session';
import { Ballot, Change, different, emptyBallot, filledIn, nextUnfinished, pickIn, unfinished, withChange } from './ballot';
import { EDITION } from './edition';
import { lockOf, timeLeft } from './lock';

interface Opened {
  person: string;
  ceremony: Date | null;
  list: NomineeList | null;
  ballot: Ballot;
  images: Images | null;
}

/** The person's own Ballot. A tap shows at once, and goes back if the database does not take it. */
@Injectable({ providedIn: 'root' })
export class BallotStore {
  private readonly backend = inject(Backend);
  private readonly session = inject(Session);

  private readonly opened = resource({
    params: () => {
      const state = this.session.state();
      return state.kind === 'joined' ? state.id : undefined;
    },
    loader: async ({ params: person }): Promise<Opened> => {
      const backend = await this.backend.open();
      const [ceremony, list, ballot, images] = await Promise.all([
        backend.readCeremony(EDITION),
        backend.readNominees(EDITION),
        backend.readBallot(EDITION, person),
        // Text Posters take their place, so this never keeps anyone from the Ballot.
        backend.readImages(EDITION).catch(() => null),
      ]);
      return { person, ceremony, list, ballot, images };
    },
  });
  private readonly current = computed(() => (this.opened.hasValue() ? this.opened.value() : null));
  private readonly saved = linkedSignal(() => this.current()?.ballot ?? emptyBallot());
  private readonly waiting = linkedSignal<Opened | null, Change[]>({ source: this.current, computation: () => [] });
  private readonly time = signal(new Date());
  readonly now = this.time.asReadonly();
  /** One change at a time, so that two quick taps are saved in the order they were made. */
  private queue: Promise<unknown> = Promise.resolve();

  readonly status = computed(() => (this.opened.error() ? 'failed' : this.current() ? 'open' : 'loading'));
  readonly films = computed(() => new Map(this.current()?.list?.films.map((film) => [film.id, film])));
  readonly images = computed(() => this.current()?.images ?? null);
  readonly categories = computed(() => this.current()?.list?.categories ?? []);
  readonly ballot = computed(() => this.waiting().reduce(withChange, this.saved()));
  readonly unfinished = computed(() => unfinished(this.ballot(), this.categories()));
  readonly different = computed(() => different(this.ballot(), this.categories()));
  /** Why the last change was not saved. */
  readonly problem = linkedSignal<Opened | null, 'locked' | 'failed' | null>({ source: this.current, computation: () => null });

  readonly lock = computed(() => {
    const ceremony = this.current()?.ceremony;
    return ceremony ? lockOf(ceremony) : null;
  });
  readonly timeLeft = computed(() => {
    const lock = this.lock();
    return lock && timeLeft(lock, this.now());
  });
  readonly canChange = computed(() => this.timeLeft() !== null);
  /** By the clock of the phone. The database has the last word. */
  readonly isLocked = computed(() => this.lock() !== null && !this.canChange());

  constructor() {
    const { defaultView: window } = inject(DOCUMENT);
    const timer = window?.setInterval(() => this.time.set(new Date()), 10_000);
    inject(DestroyRef).onDestroy(() => window?.clearInterval(timer));
  }

  retry(): void {
    this.opened.reload();
  }

  pickIn = (category: string, pick: Change['pick']) => {
    const found = this.categories().find(({ id }) => id === category);
    return found ? pickIn(this.ballot(), found, pick) : null;
  };

  nextUnfinished = (from: string) => nextUnfinished(this.ballot(), this.categories(), from);

  async change(change: Change): Promise<void> {
    const opened = this.current();
    if (!opened || !this.canChange()) return;
    this.problem.set(null);
    this.waiting.update((changes) => [...changes, change]);
    const categories = this.categories();
    const saving = this.queue.then(async () => (await this.backend.open()).savePick(EDITION, opened.person, change, (ballot) => filledIn(ballot, categories)));
    this.queue = saving.catch(() => {});
    const problem = await saving.then(
      () => null,
      (error) => ((error as { code?: string } | null)?.code === 'permission-denied' ? 'locked' : 'failed'),
    );
    // Someone else may have signed in on this phone in the meantime.
    if (this.current() !== opened) return;
    if (problem) this.problem.set(problem);
    else this.saved.update((ballot) => withChange(ballot, change));
    this.waiting.update((changes) => changes.filter((one) => one !== change));
  }
}
