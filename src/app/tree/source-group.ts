import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { DataSourceSummary } from '../models/data-source';
import { Icon } from '../ui/icon/icon';
import { SourceItem } from './source-item';

@Component({
    selector: 'mtx-source-group',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon, SourceItem],
    host: { class: 'block' },
    template: `
    <div class="flex items-center gap-2 pt-3 pb-1.5 px-3 select-none">
      <mtx-icon class="text-[13px] text-muted" [name]="glyph()" />
      <span class="flex-1 text-[13px] text-ink truncate">{{ label() }}</span>
      <span class="text-[10px] text-faint">{{ sources().length }}</span>
    </div>
    @for (source of sources(); track source.id) {
      <mtx-source-item class="block pl-3" [source]="source" />
    }
  `,
})
export class SourceGroup {
    readonly label = input.required<string>();
    readonly glyph = input.required<string>();
    readonly sources = input.required<DataSourceSummary[]>();
}
