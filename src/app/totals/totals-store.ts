import { computed, inject, Injectable, resource } from '@angular/core';
import { Backend } from '../backend/backend';
import { BallotStore } from '../ballot/ballot-store';
import { EDITION } from '../ballot/edition';
import { Session } from '../session/session';

/** How many people picked each Nominee. The server counts once, some minutes after the Lock, and it never changes. */
@Injectable({ providedIn: 'root' })
export class TotalsStore {
  private readonly backend = inject(Backend);
  private readonly session = inject(Session);
  private readonly ballot = inject(BallotStore);

  private readonly opened = resource({
    params: () => {
      const state = this.session.state();
      return state.kind === 'joined' && state.approval === 'approved' && this.ballot.isLocked() ? state.id : undefined;
    },
    loader: async () => {
      try {
        return await (await this.backend.open()).readTotals(EDITION);
      } catch (error) {
        // The clock of the phone is a little ahead, and picks did not close yet.
        if ((error as { code?: string } | null)?.code === 'permission-denied') return null;
        throw error;
      }
    },
  });

  readonly totals = computed(() => (this.opened.hasValue() ? this.opened.value() : null));
  /** Null when there is nothing to say: before the Lock, for people who are not approved, and while it opens. */
  readonly notice = computed(() => (this.opened.error() ? 'failed' : this.opened.value() === null ? 'soon' : null));

  /** Asks again, unless they are already here. */
  lookAgain(): void {
    if (this.notice()) this.opened.reload();
  }
}
