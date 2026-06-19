import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { ProviderIconService } from '../core/provider-icon.service';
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
    private readonly icons = inject(ProviderIconService);

    readonly label = input.required<string>();
    readonly glyph = input.required<string>();
    readonly kind = input<string>('');
    readonly sources = input.required<DataSourceSummary[]>();

    color(): string {
        return this.icons.colorFor(this.kind() || this.sources()[0]?.kind || '');
    }
}
