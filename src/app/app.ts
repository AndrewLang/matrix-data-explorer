import { ChangeDetectionStrategy, Component } from '@angular/core';

import { AppShell } from './shell/app-shell/app-shell';

@Component({
  selector: 'mtx-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppShell],
  templateUrl: './app.html',
})
export class App { }
