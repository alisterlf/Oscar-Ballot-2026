import { Component, computed, effect, inject, Injector, signal, untracked } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Backend } from '../backend/backend';
import { LanguageService } from '../language/language-service';
import { Session } from '../session/session';
import type { MyGroup } from './group';

/** The Groups the person is in, and where they create one. */
@Component({
  selector: 'app-my-groups',
  imports: [MatButton, MatListModule, RouterLink, TranslatePipe],
  templateUrl: './my-groups.html',
  styleUrl: './my-groups.scss',
})
export class MyGroups {
  private readonly backend = inject(Backend);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly language = inject(LanguageService).current;

  protected readonly approval = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' ? state.approval : null;
  });
  /** Null for whoever cannot be in a Group. */
  private readonly me = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' && state.approval === 'approved' ? state.id : null;
  });
  protected readonly groups = signal<MyGroup[] | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    effect(() => {
      if (this.me()) untracked(() => this.load());
    });
  }

  protected async load(): Promise<void> {
    const me = this.me();
    if (!me) return;
    this.failed.set(false);
    try {
      const groups = await (await this.backend.open()).readGroups(me);
      this.groups.set(groups.sort((one, other) => one.name.localeCompare(other.name, this.language())));
    } catch {
      this.failed.set(true);
    }
  }

  protected async create(): Promise<void> {
    const { askGroupName } = await import('./group-name-dialog');
    askGroupName(this.injector, {
      title: 'groups.createTitle',
      confirm: 'groups.create',
      name: '',
      save: async (name) => {
        const answer = await (await this.backend.open()).createGroup(name);
        if (answer.kind === 'too-many') return 'tooMany';
        await this.router.navigateByUrl(`/groups/${answer.group}`);
        return null;
      },
    });
  }
}
