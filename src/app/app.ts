import { ChangeDetectionStrategy, Component } from '@angular/core';

import { AppShell } from './shell/app-shell/app-shell';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppShell],
  template: `<app-shell />`,
  styles: [],
})
export class App { }
