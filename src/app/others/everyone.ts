import { afterNextRender, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { BackArrow } from '../icons/back-arrow';
import { LanguageService } from '../language/language-service';
import { CardsStore } from './cards-store';
import { FROM_LIST } from './person-ballot';

/** Everyone whose Ballot can be opened, after the Lock. */
@Component({
  selector: 'app-everyone',
  imports: [BackArrow, MatButton, MatIconButton, MatListModule, RouterLink, TranslatePipe],
  template: `
    <header>
      <a matIconButton routerLink="/" [attr.aria-label]="'ballot.back' | translate">
        <app-back-arrow />
      </a>
      <h1 #heading tabindex="-1">{{ 'others.title' | translate }}</h1>
    </header>

    <div role="status">
      @switch (store.status()) {
        @case ('closed') {
          <p>{{ 'others.closed' | translate }}</p>
        }
        @case ('loading') {
          <p>{{ 'start.loading' | translate }}</p>
        }
        @case ('failed') {
          <p>{{ 'start.failed' | translate }}</p>
          <button matButton="filled" type="button" (click)="store.lookAgain()">{{ 'start.retry' | translate }}</button>
        }
        @case ('open') {
          @if (!people().length) {
            <p>{{ 'others.nobody' | translate }}</p>
          }
        }
      }
    </div>

    <mat-nav-list>
      @for (person of people(); track person.id) {
        <a mat-list-item [routerLink]="['/ballots', person.id]" [state]="fromList">
          @if (person.photoUrl; as photo) {
            <img matListItemAvatar [src]="photo" alt="" referrerpolicy="no-referrer" />
          }
          <span matListItemTitle>{{ person.displayName }}</span>
        </a>
      }
    </mat-nav-list>
  `,
  styleUrl: './everyone.scss',
})
export class Everyone {
  private readonly language = inject(LanguageService).current;
  protected readonly store = inject(CardsStore);

  protected readonly fromList = FROM_LIST;
  protected readonly people = computed(() => [...this.store.cards()].sort((one, other) => one.displayName.localeCompare(other.displayName, this.language())));
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    this.store.lookAgain();
    // Whoever uses a screen reader hears where they are.
    afterNextRender(() => this.heading().nativeElement.focus({ preventScroll: true }));
  }
}
