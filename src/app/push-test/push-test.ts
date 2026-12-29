import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { Backend } from '../backend/backend';
import { LanguageService } from '../language/language-service';
import { Session } from '../session/session';

interface Received {
  at: Date;
  title: string;
}

/**
 * A throwaway screen for https://github.com/alisterlf/awards-ballot/issues/22: does a push reminder
 * reach this phone? It is only published on the test project, and its texts are not translated.
 */
@Component({
  selector: 'app-push-test',
  imports: [DatePipe, MatButton, RouterLink],
  template: `
    @if (opened(); as message) {
      <h1>Página certa: aviso {{ message }}</h1>
      <p>Você chegou aqui tocando no aviso {{ message }}.</p>
    } @else {
      <h1>Teste de avisos</h1>
    }

    <ul>
      <li>Aberto pelo ícone (instalado): {{ installed ? 'sim' : 'não' }}</li>
      <li>Este navegador aceita avisos: {{ supported ? 'sim' : 'não' }}</li>
      <li>Permissão: {{ permission() }}</li>
      <li>Idioma do app: {{ language.current() }}</li>
      <li>Conta: {{ session.state().kind === 'joined' ? 'conectada' : 'não conectada' }}</li>
    </ul>

    <button matButton="filled" type="button" [disabled]="working()" (click)="turnOn()">Permitir avisos neste aparelho</button>
    <p role="status">{{ result() }}</p>

    <h2>Chegaram com o app aberto</h2>
    <ol>
      @for (message of received(); track message) {
        <li>{{ message.at | date: 'HH:mm:ss' }}: {{ message.title }}</li>
      } @empty {
        <li>Nenhum ainda</li>
      }
    </ol>
    <a routerLink="/">Voltar para o início</a>
  `,
  styles: `
    :host {
      display: block;
    }
    h1 {
      font-size: 32px;
    }
    ul,
    ol {
      margin-block: 16px;
      padding-left: 20px;
      list-style: disc;
    }
  `,
})
export class PushTest {
  private readonly backend = inject(Backend);
  private readonly push = inject(SwPush);
  protected readonly session = inject(Session);
  protected readonly language = inject(LanguageService);

  protected readonly opened = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('message'));
  protected readonly installed = matchMedia('(display-mode: standalone)').matches;
  protected readonly supported = 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
  protected readonly permission = signal(this.supported ? Notification.permission : 'não existe aqui');
  protected readonly working = signal(false);
  protected readonly result = signal('');
  protected readonly received = signal<Received[]>([]);

  constructor() {
    this.session.start();
    this.push.messages.pipe(takeUntilDestroyed()).subscribe((message) => {
      const { notification } = message as { notification?: { title?: string } };
      this.received.update((earlier) => [...earlier, { at: new Date(), title: notification?.title ?? '(sem título)' }]);
    });
  }

  protected async turnOn(): Promise<void> {
    this.working.set(true);
    this.result.set('Ligando…');
    try {
      // Safari only asks if this is the first thing that happens after the tap.
      const permission = await Notification.requestPermission();
      this.permission.set(permission);
      if (permission !== 'granted') return this.result.set('A permissão não foi dada.');
      const backend = await this.backend.open();
      await backend.registerPhone(await navigator.serviceWorker.ready);
      this.result.set('Pronto. Este aparelho já pode receber avisos.');
    } catch (error) {
      this.result.set(`Não deu certo: ${error instanceof Error ? error.message : error}`);
    } finally {
      this.working.set(false);
    }
  }
}
