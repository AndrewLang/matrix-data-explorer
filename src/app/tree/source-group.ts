import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { DataSourceSummary } from '../models/data-source';
import { Icon } from '../ui/icon/icon';
import { SourceItem } from './source-item';

@Component({
    selector: 'mtx-source-group',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon, SourceItem],
    host: { class: 'block' },
    templateUrl: './source-group.html',
})
export class SourceGroup {
    readonly label = input.required<string>();
    readonly glyph = input.required<string>();
    readonly sources = input.required<DataSourceSummary[]>();
}
