import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { DataSourceSummary } from '../models/data-source';
import { Icon } from '../ui/icon/icon';
import { SourceItem } from './source-item';

@Component({
    selector: 'app-source-group',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon, SourceItem],
    host: { class: 'block' },
    template: `
    <div class="flex items-center gap-2 pt-2 pb-1 px-3 select-none">
      <app-icon class="text-[13px] text-muted" [name]="glyph()" />
      <span class="flex-1 text-[11px] font-semibold tracking-[0.06em] uppercase text-muted truncate">{{ label() }}</span>
      <span class="text-[10px] text-faint">{{ sources().length }}</span>
    </div>
    @for (source of sources(); track source.id) {
      <app-source-item class="block pl-3" [source]="source" />
    }
  `,
})
export class SourceGroup {
    readonly label = input.required<string>();
    readonly glyph = input.required<string>();
    readonly sources = input.required<DataSourceSummary[]>();
}
