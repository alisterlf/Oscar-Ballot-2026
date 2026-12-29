import { computed, inject, Injectable, Injector, linkedSignal, resource } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Backend } from '../backend/backend';
import { EDITION } from '../ballot/edition';
import { Session } from '../session/session';

interface Opened {
  person: string;
  films: string[];
}

interface Mark {
  film: string;
  watched: boolean;
}

/**
 * The Films the person has watched. A tap shows at once and, unlike a pick, stays while there is no connection to send
 * it. It only goes back if the database refuses it.
 */
@Injectable({ providedIn: 'root' })
export class WatchedStore {
  private readonly backend = inject(Backend);
  private readonly session = inject(Session);
  private readonly translate = inject(TranslateService);
  private readonly injector = inject(Injector);

  private readonly opened = resource({
    params: () => {
      const state = this.session.state();
      return state.kind === 'joined' ? state.id : undefined;
    },
    loader: async ({ params: person }): Promise<Opened> => ({ person, films: await (await this.backend.open()).readWatched(EDITION, person) }),
  });
  private readonly current = computed(() => (this.opened.hasValue() ? this.opened.value() : null));
  private readonly saved = linkedSignal((): ReadonlySet<string> => new Set(this.current()?.films));
  /** Not in the database yet, in the order they were made. */
  private readonly waiting = linkedSignal<Opened | null, Mark[]>({ source: this.current, computation: () => [] });

  readonly status = computed(() => (this.opened.error() ? 'failed' : this.current() ? 'open' : 'loading'));
  /** By Film id. */
  readonly films = computed(() => this.waiting().reduce(withMark, this.saved()));

  retry(): void {
    this.opened.reload();
  }

  async mark(film: string, watched: boolean): Promise<void> {
    const opened = this.current();
    if (!opened) return;
    const mark = { film, watched };
    this.waiting.update((marks) => [...marks, mark]);
    const isSaved = await this.backend
      .open()
      .then((backend) => backend.saveWatched(EDITION, opened.person, film, watched))
      .then(
        () => true,
        () => false,
      );
    // Someone else may have signed in on this phone in the meantime.
    if (this.current() !== opened) return;
    if (isSaved) this.saved.update((films) => withMark(films, mark));
    this.waiting.update((marks) => marks.filter((one) => one !== mark));
    if (!isSaved) await this.sayNotSaved();
  }

  /** Loaded only when it is needed, which is almost never. */
  private async sayNotSaved(): Promise<void> {
    const { MatSnackBar } = await import('@angular/material/snack-bar');
    this.injector.get(MatSnackBar).open(this.translate.instant('films.notSaved'), undefined, { duration: 6000 });
  }
}

function withMark(films: ReadonlySet<string>, { film, watched }: Mark): ReadonlySet<string> {
  const changed = new Set(films);
  if (watched) changed.add(film);
  else changed.delete(film);
  return changed;
}
