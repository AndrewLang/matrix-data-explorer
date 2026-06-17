import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';

import { AppHealthService } from '../../core/app-health.service';
import { Center } from '../center/center';
import { LeftPane } from '../left-pane/left-pane';
import { RightPane } from '../right-pane/right-pane';
import { StatusBar } from '../status-bar/status-bar';
import { TopBar } from '../top-bar/top-bar';

@Component({
    selector: 'app-shell',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [TopBar, LeftPane, Center, RightPane, StatusBar],
    template: `
    <div class="shell">
      <app-top-bar />
      <div class="workspace">
        <app-left-pane />
        <app-center />
        <app-right-pane />
      </div>
      <app-status-bar />
    </div>
  `,
    styles: [
        `
      .shell {
        display: flex;
        flex-direction: column;
        height: 100vh;
      }
      .workspace {
        display: flex;
        flex: 1;
        min-height: 0;
      }
    `,
    ],
})
export class AppShell implements OnInit {
    private readonly health = inject(AppHealthService);

    ngOnInit(): void {
        void this.health.refresh();
    }
}
