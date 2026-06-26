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
    selector: 'mtx-sql-editor',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'block h-full' },
    templateUrl: './sql-editor.html',
})
export class SqlEditor implements AfterViewInit, OnDestroy {
    private readonly loader = inject(MonacoLoaderService);
    private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');

    readonly value = model<string>('');
    readonly cursorLine = output<number>();
    readonly save = output<void>();

    private editor?: Monaco.editor.IStandaloneCodeEditor;
    private themeObserver?: MutationObserver;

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
        this.applyTheme(monaco);
        this.editor = monaco.editor.create(this.host().nativeElement, {
            value: this.value(),
            language: 'sql',
            theme: 'matrix',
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
        this.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
            this.save.emit();
        });
        this.themeObserver = new MutationObserver(() => this.applyTheme(monaco));
        this.themeObserver.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-theme'],
        });
    }

    ngOnDestroy(): void {
        this.themeObserver?.disconnect();
        this.editor?.dispose();
    }

    private applyTheme(monaco: typeof Monaco): void {
        const styles = getComputedStyle(document.documentElement);
        const read = (token: string): string => styles.getPropertyValue(token).trim();
        const isLight = document.documentElement.dataset['theme'] === 'light';
        monaco.editor.defineTheme('matrix', {
            base: isLight ? 'vs' : 'vs-dark',
            inherit: true,
            rules: [],
            colors: {
                'editor.background': read('--color-field'),
                'editor.foreground': read('--color-ink'),
                'editorGutter.background': read('--color-field'),
                'editorLineNumber.foreground': read('--color-faint'),
                'editorLineNumber.activeForeground': read('--color-muted'),
                'editorCursor.foreground': read('--color-accent'),
                'editor.lineHighlightBackground': read('--color-hover'),
                'editor.selectionBackground': read('--color-active'),
                'editorWidget.background': read('--color-panel'),
                'editorWidget.border': read('--color-border'),
                'input.background': read('--color-field'),
                'dropdown.background': read('--color-panel'),
            },
        });
        monaco.editor.setTheme('matrix');
    }
}
