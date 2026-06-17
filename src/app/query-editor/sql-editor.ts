import {
    AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    OnDestroy,
    effect,
    inject,
    model,
    output,
    viewChild,
} from '@angular/core';

import type * as Monaco from 'monaco-editor';

import { MonacoLoaderService } from './monaco-loader.service';

@Component({
    selector: 'app-sql-editor',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<div #host class="editor-host"></div>`,
    styles: [
        `
      :host {
        display: block;
        height: 100%;
      }
      .editor-host {
        height: 100%;
        width: 100%;
      }
    `,
    ],
})
export class SqlEditor implements AfterViewInit, OnDestroy {
    private readonly loader = inject(MonacoLoaderService);
    private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');

    readonly value = model<string>('');
    readonly cursorLine = output<number>();

    private editor?: Monaco.editor.IStandaloneCodeEditor;

    constructor() {
        effect(() => {
            const next = this.value();
            if (this.editor && this.editor.getValue() !== next) {
                this.editor.setValue(next);
            }
        });
    }

    async ngAfterViewInit(): Promise<void> {
        const monaco = await this.loader.load();
        this.editor = monaco.editor.create(this.host().nativeElement, {
            value: this.value(),
            language: 'sql',
            theme: 'vs-dark',
            automaticLayout: true,
            minimap: { enabled: false },
            fontFamily: 'Cascadia Code, Consolas, monospace',
            fontSize: 13,
            scrollBeyondLastLine: false,
            tabSize: 2,
        });
        this.editor.onDidChangeModelContent(() => {
            this.value.set(this.editor?.getValue() ?? '');
        });
        this.editor.onDidChangeCursorPosition((event) => {
            this.cursorLine.emit(event.position.lineNumber - 1);
        });
    }

    ngOnDestroy(): void {
        this.editor?.dispose();
    }
}
