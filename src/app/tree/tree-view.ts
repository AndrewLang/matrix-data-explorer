import {
    ChangeDetectionStrategy,
    Component,
    effect,
    inject,
    input,
    output,
    signal,
} from '@angular/core';

import { ProviderIconService } from '../core/provider-icon.service';
import { Icon } from '../ui/icon/icon';
import { TreeNodeModel } from './tree-node-component-base';

interface RuntimeNode {
    model: TreeNodeModel;
    path: string[];
    depth: number;
    expanded: boolean;
    loading: boolean;
    loaded: boolean;
    children: RuntimeNode[];
}

interface VisibleRow {
    node: RuntimeNode;
}

@Component({
    selector: 'mtx-tree-view',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Icon],
    templateUrl: './tree-view.html',
})
export class TreeView {
    private readonly icons = inject(ProviderIconService);

    readonly roots = input.required<TreeNodeModel[]>();
    readonly sourceKind = input('');
    readonly loadChildren = input.required<(path: string[]) => Promise<TreeNodeModel[]>>();
    readonly activated = output<TreeNodeModel>();
    readonly nodeMenu = output<{ node: TreeNodeModel; x: number; y: number }>();

    private nodes: RuntimeNode[] = [];
    private readonly revision = signal(0);

    readonly rows = (): VisibleRow[] => {
        this.revision();
        const rows: VisibleRow[] = [];
        this.collect(this.nodes, rows);
        return rows;
    };

    constructor() {
        effect(() => {
            const expanded = this.snapshotExpanded(this.nodes);
            this.nodes = this.roots().map((model) => this.toRuntime(model, [model.id], 0));
            this.bump();
            if (expanded.size) {
                void this.restoreExpansion(this.nodes, expanded);
            }
        });
    }

    onRow(node: RuntimeNode): void {
        if (node.model.expandable) {
            void this.toggle(node);
            return;
        }
        this.activated.emit(node.model);
    }

    onContext(event: MouseEvent, node: RuntimeNode): void {
        event.preventDefault();
        event.stopPropagation();
        this.nodeMenu.emit({ node: node.model, x: event.clientX, y: event.clientY });
    }

    glyphFor(node: RuntimeNode): string {
        if (node.model.glyph) {
            return node.model.glyph;
        }
        switch (node.model.kind) {
            case 'database':
                return 'database-fill';
            case 'schema':
                return 'diagram-2';
            case 'folder':
                return 'folder2';
            case 'table':
                return 'table';
            case 'view':
                return 'eye';
            case 'container':
                return 'box-seam';
            case 'file':
                return 'file-earmark';
            default:
                return 'dot';
        }
    }

    iconColorFor(node: RuntimeNode): string {
        return '';
    }

    private async toggle(node: RuntimeNode): Promise<void> {
        if (node.expanded) {
            node.expanded = false;
            this.bump();
            return;
        }
        await this.expandNode(node);
    }

    private async expandNode(node: RuntimeNode): Promise<void> {
        node.expanded = true;
        if (!node.loaded) {
            node.loading = true;
            this.bump();
            const children = await this.loadChildren()(node.path);
            node.children = children.map((model) =>
                this.toRuntime(model, [...node.path, model.id], node.depth + 1),
            );
            node.loaded = true;
            node.loading = false;
        }
        this.bump();
    }

    private snapshotExpanded(nodes: RuntimeNode[], acc = new Set<string>()): Set<string> {
        for (const node of nodes) {
            if (node.expanded) {
                acc.add(node.path.join('\u0000'));
                this.snapshotExpanded(node.children, acc);
            }
        }
        return acc;
    }

    private async restoreExpansion(nodes: RuntimeNode[], expanded: Set<string>): Promise<void> {
        for (const node of nodes) {
            if (node.model.expandable && expanded.has(node.path.join('\u0000'))) {
                await this.expandNode(node);
                await this.restoreExpansion(node.children, expanded);
            }
        }
    }

    private collect(nodes: RuntimeNode[], rows: VisibleRow[]): void {
        for (const node of nodes) {
            rows.push({ node });
            if (node.expanded) {
                this.collect(node.children, rows);
            }
        }
    }

    private toRuntime(model: TreeNodeModel, path: string[], depth: number): RuntimeNode {
        return {
            model,
            path,
            depth,
            expanded: false,
            loading: false,
            loaded: false,
            children: [],
        };
    }

    private bump(): void {
        this.revision.update((value) => value + 1);
    }
}
