import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

/** Public: it opens without signing in and without loading Firebase. */
@Component({
  selector: 'app-privacy',
  imports: [RouterLink, TranslatePipe],
  template: `
    <a routerLink="/">{{ 'privacy.back' | translate }}</a>
    <h1>{{ 'privacy.title' | translate }}</h1>
    <p class="updated">{{ 'privacy.updated' | translate }}</p>
    @for (section of 'privacy.sections' | translate; track $index) {
      <section>
        <h2>{{ section.title }}</h2>
        @for (paragraph of section.text; track $index) {
          <p>{{ paragraph }}</p>
        }
      </section>
    }
  `,
  styleUrl: './privacy.scss',
})
export class Privacy {}
