import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { Svgs } from './svgs';

@Component({
    selector: 'mtx-icon',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'inline-flex items-center justify-center leading-none' },
    templateUrl: './icon.html',
})
export class Icon {
    private readonly svgs = inject(Svgs);
    private readonly sanitizer = inject(DomSanitizer);

    readonly name = input.required<string>();

    readonly markup = computed<SafeHtml>(() => {
        const safeName = this.name().replace(/[^a-z0-9-]/gi, '');
        const svg = this.svgs.get(this.name());
        const html = svg ?? `<i class="bi bi-${safeName} leading-none" aria-hidden="true"></i>`;
        return this.sanitizer.bypassSecurityTrustHtml(html);
    });
}
