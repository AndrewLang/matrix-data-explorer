import { ChangeDetectionStrategy, Component } from '@angular/core';

import { AppShell } from './shell/app-shell/app-shell';

@Component({
  selector: 'mtx-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppShell],
  template: `<mtx-shell />`,
})
export class App { }
