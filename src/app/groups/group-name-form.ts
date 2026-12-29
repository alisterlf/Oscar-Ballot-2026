import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Component, input, linkedSignal, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { toGroupName } from './group';

/**
 * For a new Group, and to change the name of one. It opens inside the page, takes the focus, and gives it back when it
 * closes. It only closes once the name is saved.
 */
@Component({
  selector: 'app-group-name-form',
  imports: [CdkTrapFocus, MatButton, MatCardModule, MatFormFieldModule, MatInput, ReactiveFormsModule, TranslatePipe],
  template: `
    <mat-card class="question" appearance="outlined" [cdkTrapFocus]="false" cdkTrapFocusAutoCapture>
      <mat-card-header>
        <mat-card-title>{{ heading() | translate }}</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <form (submit)="$event.preventDefault(); submit()">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ 'groups.name' | translate }}</mat-label>
            <input matInput autocomplete="off" [formControl]="control()" />
            <mat-hint>{{ 'groups.nameHint' | translate }}</mat-hint>
            <mat-error>{{ 'groups.nameError' | translate }}</mat-error>
          </mat-form-field>
          <div role="alert">
            @if (problem(); as problem) {
              <p>{{ 'groups.' + problem | translate }}</p>
            }
          </div>
          <div class="buttons">
            <button matButton="filled" type="submit" [disabled]="working()" disabledInteractive>{{ confirm() | translate }}</button>
            <button matButton="outlined" type="button" [disabled]="working()" disabledInteractive (click)="closed.emit()">{{ 'groups.cancel' | translate }}</button>
          </div>
        </form>
      </mat-card-content>
    </mat-card>
  `,
  styles: `
    mat-form-field {
      width: 100%;
      margin-top: 12px;
    }
    p {
      margin-top: 12px;
      color: var(--mat-sys-error);
      font-weight: 700;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 16px;
    }
  `,
})
export class GroupNameForm {
  /** Both are texts of the app. */
  readonly heading = input.required<string>();
  readonly confirm = input.required<string>();
  /** The name now, or nothing for a new Group. */
  readonly name = input('');
  /** Resolves to why it was not saved, or to null. */
  readonly save = input.required<(name: string) => Promise<'tooMany' | null>>();
  readonly closed = output();

  protected readonly control = linkedSignal(
    () => new FormControl(this.name(), { nonNullable: true, validators: ({ value }) => (toGroupName(value) ? null : { groupName: true }) }),
  );
  protected readonly working = signal(false);
  protected readonly problem = signal<'failed' | 'tooMany' | null>(null);

  protected async submit(): Promise<void> {
    const name = toGroupName(this.control().value);
    if (!name) return this.control().markAsTouched();
    if (this.working()) return;
    this.working.set(true);
    this.problem.set(null);
    try {
      const problem = await this.save()(name);
      this.problem.set(problem);
      if (!problem) this.closed.emit();
    } catch {
      this.problem.set('failed');
    } finally {
      this.working.set(false);
    }
  }
}
