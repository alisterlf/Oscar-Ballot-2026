import { Component, inject, Injector, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Session } from '../session/session';

/** Loaded only when someone asks for it. */
export function openEraseAccount(injector: Injector): void {
  injector.get(MatDialog).open(EraseAccount, { width: '448px', maxWidth: 'calc(100vw - 32px)' });
}

/** Says what will be lost, and erases it only after the person confirms. */
@Component({
  selector: 'app-erase-account',
  imports: [MatButton, MatDialogModule, TranslatePipe],
  templateUrl: './erase-account.html',
  styleUrl: './erase-account.scss',
})
export class EraseAccount {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly dialog = inject<MatDialogRef<EraseAccount>>(MatDialogRef);
  protected readonly working = signal(false);
  protected readonly failed = signal(false);

  protected async erase(): Promise<void> {
    if (this.working()) return;
    this.working.set(true);
    this.failed.set(false);
    this.dialog.disableClose = true;
    try {
      await this.session.erase();
      // Only the first page says that it worked.
      await this.router.navigateByUrl('/');
      this.dialog.close();
    } catch {
      this.failed.set(true);
    } finally {
      this.working.set(false);
      this.dialog.disableClose = false;
    }
  }
}
