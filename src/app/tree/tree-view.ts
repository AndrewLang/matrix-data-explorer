import {
    ChangeDetectionStrategy,
    Component,
    effect,
    input,
    output,
    signal,
} from '@angular/core';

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
    template: `
    <ul class="list-none m-0 p-0">
      @for (row of rows(); track row.node.model.id) {
        <li
          class="flex items-center gap-1.5 h-[28px] pr-2 cursor-pointer text-muted text-[13px] whitespace-nowrap rounded-[3px] hover:bg-hover hover:text-ink"
          [style.paddingLeft.px]="16 + row.node.depth * 16"
          (click)="onRow(row.node)"
        >
          <span class="w-3 text-center text-[10px] text-faint">
            @if (row.node.model.expandable) {
              <mtx-icon [name]="row.node.expanded ? 'caret-down-fill' : 'caret-right-fill'" />
            }
          </span>
          <mtx-icon class="w-4 text-center mr-1" [name]="glyphFor(row.node)" />
          <span class="truncate min-w-0">{{ row.node.model.label }}</span>
          @if (row.node.loading) {
            <span class="text-faint"><mtx-icon name="arrow-repeat" /></span>
          }
        </li>
      }
    </ul>
  `,
})
export class TreeView {
    readonly roots = input.required<TreeNodeModel[]>();
    readonly loadChildren = input.required<(path: string[]) => Promise<TreeNodeModel[]>>();
    readonly activated = output<TreeNodeModel>();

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
            this.nodes = this.roots().map((model) => this.toRuntime(model, [model.id], 0));
            this.bump();
        });
    }

    onRow(node: RuntimeNode): void {
        if (node.model.expandable) {
            void this.toggle(node);
            return;
        }
        this.activated.emit(node.model);
    }

    glyphFor(node: RuntimeNode): string {
        switch (node.model.kind) {
            case 'database':
                return 'database';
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

    private async toggle(node: RuntimeNode): Promise<void> {
        node.expanded = !node.expanded;
        if (node.expanded && !node.loaded) {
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
