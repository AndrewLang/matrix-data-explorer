import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { EmptyState } from '../../ui/empty-state/empty-state';
import { IconButton } from '../../ui/icon-button/icon-button';
import { SearchBox } from '../../ui/search-box/search-box';

@Component({
    selector: 'app-left-pane',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IconButton, SearchBox, EmptyState],
    template: `
    <aside class="left-pane">
      <div class="header">
        <span class="title">DATA SOURCES</span>
        <app-icon-button glyph="+" title="Add data source" />
      </div>
      <div class="search">
        <app-search-box placeholder="Search data sources..." [(value)]="filter" />
      </div>
      <div class="body">
        <app-empty-state
          glyph="🗄"
          title="No data sources yet"
          hint="Add a connection to get started."
        />
      </div>
      <div class="footer">
        <app-icon-button glyph="⚙" label="Settings" />
      </div>
    </aside>
  `,
    styleUrl: './left-pane.scss',
})
export class LeftPane {
    readonly filter = signal('');
}
