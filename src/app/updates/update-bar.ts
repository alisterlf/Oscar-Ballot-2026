import { DOCUMENT, Component, DestroyRef, inject, InjectionToken, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { SwUpdate } from '@angular/service-worker';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, merge } from 'rxjs';

export const RELOAD = new InjectionToken<() => void>('Reloads the app', {
  factory: () => {
    const { location } = inject(DOCUMENT);
    return () => location.reload();
  },
});

/** Says that a new version is ready. The app never reloads by itself. */
@Component({
  selector: 'app-update-bar',
  imports: [MatButton, TranslatePipe],
  template: `
    <div role="status">
      @if (ready()) {
        <div class="bar">
          <span>{{ 'update.ready' | translate }}</span>
          <button matButton="filled" type="button" (click)="reload()">{{ 'update.button' | translate }}</button>
        </div>
      }
    </div>
  `,
  styleUrl: './update-bar.scss',
})
export class UpdateBar {
  private readonly updates = inject(SwUpdate);
  protected readonly reload = inject(RELOAD);
  protected readonly ready = signal(false);

  constructor() {
    merge(this.updates.versionUpdates.pipe(filter(({ type }) => type === 'VERSION_READY')), this.updates.unrecoverable)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.ready.set(true));
    this.checkWhenReopened();
  }

  /** An installed app can stay open for days, and only looks for a new version by itself when it starts. */
  private checkWhenReopened(): void {
    if (!this.updates.isEnabled) return;
    const document = inject(DOCUMENT);
    const check = () => {
      if (document.visibilityState === 'visible') this.updates.checkForUpdate().catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', check));
  }
}
