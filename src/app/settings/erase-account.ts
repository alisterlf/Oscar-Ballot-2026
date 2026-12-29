import { Location } from '@angular/common';
import { afterRenderEffect, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Session } from '../session/session';
import { Start } from '../start/start';
import type { FROM_MENU } from './settings';

/** Says what will be lost, and erases it only after the person confirms. */
@Component({
  selector: 'app-erase-account',
  imports: [MatButton, Start, TranslatePipe],
  templateUrl: './erase-account.html',
  styleUrl: './erase-account.scss',
})
export class EraseAccount {
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  protected readonly working = signal(false);
  protected readonly failed = signal(false);

  constructor() {
    this.session.start();
    // Whoever uses a screen reader hears where they are.
    afterRenderEffect(() => this.heading()?.nativeElement.focus({ preventScroll: true }));
  }

  protected async erase(): Promise<void> {
    if (this.working()) return;
    this.working.set(true);
    this.failed.set(false);
    try {
      await this.session.erase();
      // Only the first page says that it worked.
      await this.router.navigateByUrl('/', { replaceUrl: true });
    } catch {
      this.failed.set(true);
    } finally {
      this.working.set(false);
    }
  }

  /** Back to where the person was when they opened the menu. */
  protected cancel(): void {
    const state = this.location.getState() as Partial<typeof FROM_MENU> | null;
    if (state?.fromMenu) this.location.back();
    else this.router.navigateByUrl('/', { replaceUrl: true });
  }
}
