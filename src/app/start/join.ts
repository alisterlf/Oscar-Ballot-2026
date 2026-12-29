import { Component, computed, ElementRef, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import type { Account } from '../backend/firebase-backend';
import { DISPLAY_NAME_MAX, toDisplayName } from '../session/display-name';
import { Session } from '../session/session';

/** Nothing about the person is saved in the database before they agree here. */
@Component({
  selector: 'app-join',
  imports: [MatButton, MatFormFieldModule, MatInput, ReactiveFormsModule, TranslatePipe],
  templateUrl: './join.html',
  styleUrl: './join.scss',
})
export class Join {
  private readonly session = inject(Session);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');

  readonly account = input.required<Account>();
  protected readonly name = linkedSignal(
    () =>
      new FormControl(this.account().googleName.slice(0, DISPLAY_NAME_MAX).trim(), {
        nonNullable: true,
        validators: ({ value }) => (toDisplayName(value) ? null : { displayName: true }),
      }),
  );
  protected readonly photoUrl = computed(() => this.account().photoUrl);
  protected readonly working = signal(false);
  protected readonly problem = signal<'failed' | 'full' | null>(null);

  protected async join(): Promise<void> {
    const name = toDisplayName(this.name().value);
    if (!name) {
      this.name().markAsTouched();
      this.nameInput().nativeElement.focus();
      return;
    }
    await this.attempt(async () => {
      if ((await this.session.join(name)) === 'full') this.problem.set('full');
    });
  }

  protected decline(): Promise<void> {
    return this.attempt(() => this.session.decline());
  }

  private async attempt(action: () => Promise<void>): Promise<void> {
    if (this.working()) return;
    this.working.set(true);
    this.problem.set(null);
    try {
      await action();
    } catch {
      this.problem.set('failed');
    } finally {
      this.working.set(false);
    }
  }
}
