import { Component, inject, Injector, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { toGroupName } from './group';

export interface NameQuestion {
  /** Both are texts of the app. */
  title: string;
  confirm: string;
  /** The name now, or nothing for a new Group. */
  name: string;
  /** Resolves to why it was not saved, or to null. */
  save: (name: string) => Promise<'tooMany' | null>;
}

/** Loaded only when someone asks for it. */
export function askGroupName(injector: Injector, question: NameQuestion): void {
  injector.get(MatDialog).open(GroupNameDialog, { data: question, width: '448px', maxWidth: 'calc(100vw - 32px)' });
}

/** For a new Group, and to change the name of one. It only closes once the name is saved. */
@Component({
  selector: 'app-group-name-dialog',
  imports: [MatButton, MatDialogModule, MatFormFieldModule, MatInput, ReactiveFormsModule, TranslatePipe],
  template: `
    <h2 matDialogTitle>{{ question.title | translate }}</h2>
    <form (submit)="$event.preventDefault(); save()">
      <mat-dialog-content>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'groups.name' | translate }}</mat-label>
          <input matInput autocomplete="off" [formControl]="name" />
          <mat-hint>{{ 'groups.nameHint' | translate }}</mat-hint>
          <mat-error>{{ 'groups.nameError' | translate }}</mat-error>
        </mat-form-field>
        <div role="alert">
          @if (problem(); as problem) {
            <p class="failed">{{ 'groups.' + problem | translate }}</p>
          }
        </div>
      </mat-dialog-content>
      <mat-dialog-actions>
        <button matButton="outlined" type="button" matDialogClose [disabled]="working()" disabledInteractive>{{ 'groups.cancel' | translate }}</button>
        <button matButton="filled" type="submit" [disabled]="working()" disabledInteractive>{{ question.confirm | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    .failed {
      margin-top: 16px;
      color: var(--mat-sys-error);
      font-weight: 700;
    }
  `,
})
export class GroupNameDialog {
  protected readonly question = inject<NameQuestion>(MAT_DIALOG_DATA);
  private readonly dialog = inject<MatDialogRef<GroupNameDialog>>(MatDialogRef);
  protected readonly name = new FormControl(this.question.name, {
    nonNullable: true,
    validators: ({ value }) => (toGroupName(value) ? null : { groupName: true }),
  });
  protected readonly working = signal(false);
  protected readonly problem = signal<'failed' | 'tooMany' | null>(null);

  protected async save(): Promise<void> {
    const name = toGroupName(this.name.value);
    if (!name) return this.name.markAsTouched();
    if (this.working()) return;
    this.working.set(true);
    this.problem.set(null);
    this.dialog.disableClose = true;
    try {
      const problem = await this.question.save(name);
      this.problem.set(problem);
      if (!problem) this.dialog.close();
    } catch {
      this.problem.set('failed');
    } finally {
      this.working.set(false);
      this.dialog.disableClose = false;
    }
  }
}
