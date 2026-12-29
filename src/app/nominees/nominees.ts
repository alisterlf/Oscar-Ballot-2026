import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { Backend } from '../backend/backend';
import { LanguageService } from '../language/language-service';
import { Session } from '../session/session';
import { SignIn } from '../start/sign-in';

/** The list as it is in the database, to compare with the Academy's on a phone. No screen leads here. */
@Component({
  selector: 'app-nominees',
  imports: [MatButton, SignIn, TranslatePipe],
  templateUrl: './nominees.html',
  styleUrl: './nominees.scss',
})
export class Nominees {
  private readonly backend = inject(Backend);
  protected readonly session = inject(Session);
  protected readonly language = inject(LanguageService).current;

  /** Comes from the address. */
  readonly edition = input.required<string>();

  protected readonly list = resource({
    params: () => (['joining', 'joined'].includes(this.session.state().kind) ? this.edition() : undefined),
    loader: async ({ params: edition }) => (await this.backend.open()).readNominees(edition),
  });

  protected readonly categories = computed(() => {
    const list = this.list.hasValue() ? this.list.value() : null;
    const films = new Map(list?.films.map((film) => [film.id, film]));
    return list?.categories.map((category) => ({ ...category, nominees: category.nominees.map((nominee) => ({ ...nominee, film: films.get(nominee.film)! })) }));
  });
  protected readonly count = computed(() => ({
    categories: this.categories()?.length,
    nominees: this.categories()?.reduce((sum, { nominees }) => sum + nominees.length, 0),
    films: this.list.value()?.films.length,
  }));

  constructor() {
    this.session.start();
  }
}
