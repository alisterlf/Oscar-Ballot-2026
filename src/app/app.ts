import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Settings } from './settings/settings';
import { UpdateBar } from './updates/update-bar';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, Settings, TranslatePipe, UpdateBar],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
