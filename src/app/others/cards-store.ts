import { computed, inject, Injectable, resource } from '@angular/core';
import { Backend } from '../backend/backend';
import { BallotStore } from '../ballot/ballot-store';
import { Session } from '../session/session';

/** Everyone else who is approved. It keeps the last list, so that going back to it does not start from nothing. */
@Injectable({ providedIn: 'root' })
export class CardsStore {
  private readonly backend = inject(Backend);
  private readonly session = inject(Session);
  private readonly ballot = inject(BallotStore);

  private readonly me = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' && state.approval === 'approved' && this.ballot.isLocked() ? state.id : undefined;
  });
  private readonly opened = resource({
    params: () => this.me(),
    loader: async ({ params: me }) => (await (await this.backend.open()).readCards()).filter(({ id }) => id !== me),
  });

  /** "closed" until the Lock, and for people who are not approved. */
  readonly status = computed(() => (!this.me() ? 'closed' : this.opened.error() ? 'failed' : this.opened.hasValue() ? 'open' : 'loading'));
  readonly cards = computed(() => (this.opened.hasValue() ? this.opened.value() : []));

  /** Someone may have been let in or shut out. The old list stays until the new one is here. */
  lookAgain(): void {
    if (this.status() !== 'closed') this.opened.reload();
  }
}
