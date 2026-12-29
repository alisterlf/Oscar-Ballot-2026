import { Component, computed, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Language } from '../language/language';
import { LanguageService } from '../language/language-service';
import { Session } from '../session/session';
import { ThemeService } from '../theme/theme-service';

/** What this menu says when it opens a page. The phone keeps it with the address. */
export const FROM_MENU = { fromMenu: true };

@Component({
  selector: 'app-settings',
  imports: [MatDivider, MatIconButton, MatMenuModule, RouterLink, TranslatePipe],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class Settings {
  protected readonly session = inject(Session);
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  protected readonly fromMenu = FROM_MENU;

  // Each language is written in itself, so people can find theirs.
  protected readonly languages: { id: Language; name: string }[] = [
    { id: 'pt-BR', name: 'Português' },
    { id: 'en-US', name: 'English' },
  ];
  protected readonly signedIn = computed(() => ['joining', 'joined'].includes(this.session.state().kind));
  protected readonly isAdmin = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' && state.role === 'admin';
  });
}
