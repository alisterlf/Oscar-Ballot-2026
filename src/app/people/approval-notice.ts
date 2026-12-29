import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { TranslatePipe } from '@ngx-translate/core';
import { readSetting, saveSetting } from '../device/device-storage';
import { Session, WAITED } from '../session/session';

/** Who was told on this phone which invites did not work. */
const TOLD = 'told-about-invites';

/** Says where the person stands with the Admin, when there is something to say. */
@Component({
  selector: 'app-approval-notice',
  imports: [MatButton, MatCardModule, TranslatePipe],
  template: `
    <div role="status">
      @if (notice(); as notice) {
        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>{{ 'approval.title.' + notice | translate }}</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <p>{{ 'approval.about.' + notice | translate }}</p>
            @for (invite of invites(); track $index) {
              <p>{{ 'approval.invites.' + (invite.problem ?? 'waiting') | translate: { group: invite.groupName } }}</p>
            }
          </mat-card-content>
          @if (notice === 'welcome') {
            <mat-card-actions align="end">
              <button matButton type="button" (click)="close()">{{ 'approval.gotIt' | translate }}</button>
            </mat-card-actions>
          }
        </mat-card>
      }
    </div>
  `,
  styleUrl: './approval-notice.scss',
})
export class ApprovalNotice {
  private readonly session = inject(Session);
  private readonly closed = signal(false);

  protected readonly notice = computed(() => {
    const state = this.session.state();
    if (state.kind !== 'joined') return null;
    if (state.approval !== 'approved') return state.approval === 'pending' ? 'waiting' : 'blocked';
    if (this.closed()) return null;
    const hasNews = !!state.invites?.length && readSetting(TOLD) !== state.id;
    return hasNews || readSetting(WAITED) === state.id ? 'welcome' : null;
  });

  /** To Groups. After the approval, only the ones that did not work. */
  protected readonly invites = computed(() => {
    const state = this.session.state();
    return (state.kind === 'joined' && state.invites) || [];
  });

  protected close(): void {
    const state = this.session.state();
    saveSetting(WAITED, null);
    if (state.kind === 'joined' && state.invites?.length) saveSetting(TOLD, state.id);
    this.closed.set(true);
  }
}
