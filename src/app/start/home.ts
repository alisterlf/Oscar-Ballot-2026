import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Backend } from '../backend/backend';
import { LanguageService } from '../language/language-service';

const EDITION = '2027';

/** For now, only shows that the app can read the database. */
@Component({
  selector: 'app-home',
  imports: [MatButton, RouterLink, TranslatePipe],
  template: `
    <header>
      @if (photoUrl(); as photo) {
        <img [src]="photo" alt="" width="40" height="40" referrerpolicy="no-referrer" />
      }
      <p>{{ 'home.hello' | translate: { name: displayName() } }}</p>
    </header>

    <h1>{{ 'home.ceremony' | translate }}</h1>
    @if (ceremony.error()) {
      <p role="alert">{{ 'start.failed' | translate }}</p>
      <button matButton="filled" type="button" (click)="ceremony.reload()">{{ 'start.retry' | translate }}</button>
    } @else if (ceremony.isLoading()) {
      <p role="status">{{ 'start.loading' | translate }}</p>
    } @else if (when(); as when) {
      <p class="day">{{ when.day }}</p>
      <p>{{ when.time }}</p>
    } @else {
      <p>{{ 'home.noDate' | translate }}</p>
    }
    <p class="soon">{{ 'home.soon' | translate }}</p>
    <a routerLink="/push-test">Teste de avisos</a>
  `,
  styleUrl: './home.scss',
})
export class Home {
  private readonly backend = inject(Backend);
  private readonly language = inject(LanguageService);

  readonly displayName = input.required<string>();
  readonly photoUrl = input.required<string | null>();

  protected readonly ceremony = resource({
    loader: async () => (await this.backend.open()).readCeremony(EDITION),
  });

  /** In the language and the time zone of the person. */
  protected readonly when = computed(() => {
    const date = this.ceremony.hasValue() ? this.ceremony.value() : null;
    if (!date) return null;
    const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(this.language.current(), options).format(date);
    return {
      day: format({ day: 'numeric', month: 'long' }),
      time: format({ weekday: 'long', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }),
    };
  });
}
