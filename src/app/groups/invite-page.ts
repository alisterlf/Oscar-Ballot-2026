import { Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Backend } from '../backend/backend';
import { Session } from '../session/session';
import { Start } from '../start/start';
import type { Invitation } from './group';

/**
 * Where the link of a Group leads. Google's sign-in opens in another window, so the person stays at this address
 * while they sign in and join, and the invite is still here after that.
 */
@Component({
  selector: 'app-invite-page',
  imports: [MatButton, MatCardModule, RouterLink, Start, TranslatePipe],
  templateUrl: './invite-page.html',
  styleUrl: './invite-page.scss',
})
export class InvitePage {
  private readonly backend = inject(Backend);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);

  /** Comes from the address. */
  readonly token = input.required<string>();

  protected readonly approval = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' ? state.approval : null;
  });
  /** Someone else can sign in on this phone, or the person can be approved. Then the invite is asked for again. */
  private readonly visit = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' && state.approval !== 'blocked' ? `${state.id}/${state.approval}/${this.token()}` : null;
  });
  /** Null while it opens. */
  protected readonly invitation = linkedSignal<unknown, Exclude<Invitation, { kind: 'member' }> | { kind: 'too-many' } | null>({
    source: this.visit,
    computation: () => null,
  });
  protected readonly failed = signal(false);
  protected readonly working = signal(false);

  constructor() {
    this.session.start();
    effect(() => {
      if (this.visit()) untracked(() => this.load());
    });
  }

  protected async load(): Promise<void> {
    this.failed.set(false);
    const visit = this.visit();
    try {
      const invitation = await (await this.backend.open()).openInvite(this.token());
      if (visit !== this.visit()) return;
      if (invitation.kind === 'member') return await this.openGroup(invitation.group);
      this.invitation.set(invitation);
      // The server saved it in the Profile, and the Ballot says so.
      if (invitation.kind === 'waiting') await this.session.lookAgain();
    } catch {
      if (visit === this.visit()) this.failed.set(true);
    }
  }

  protected async join(): Promise<void> {
    if (this.working()) return;
    this.working.set(true);
    this.failed.set(false);
    try {
      const joined = await (await this.backend.open()).joinGroup(this.token());
      if (joined.kind === 'joined') await this.openGroup(joined.group);
      else if (joined.kind === 'full') this.invitation.update((invitation) => (invitation?.kind === 'open' ? { ...invitation, kind: 'full' } : invitation));
      else this.invitation.set({ kind: joined.kind });
    } catch {
      this.failed.set(true);
    } finally {
      this.working.set(false);
    }
  }

  /** Going back from the Group does not stop here again. */
  private async openGroup(group: string): Promise<void> {
    await this.router.navigateByUrl(`/groups/${group}`, { replaceUrl: true });
  }
}
