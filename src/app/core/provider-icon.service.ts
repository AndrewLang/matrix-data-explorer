import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ProviderIconService {
    glyphFor(kind: string): string {
        switch (kind) {
            case 'postgres':
                return 'elephant';
            case 'sqlserver':
                return 'windows';
            case 'mysql':
                return 'database-gear';
            case 'sqlite':
                return 'leaf-fill';
            case 'mongodb':
                return 'diamond-fill';
            case 'redis':
                return 'boxes';
            case 'mariadb':
                return 'feather';
            case 'docker':
                return 'box-seam';
            case 'ssh':
                return 'terminal';
            case 'azureblob':
                return 'cloud';
            case 's3':
                return 'bucket';
            case 'elasticsearch':
                return 'search';
            default:
                return 'hdd-network';
        }
    }

    colorFor(kind: string): string {
        switch (kind) {
            case 'postgres':
                return '#4f8df7';
            case 'mysql':
                return '#2aa4d7';
            case 'sqlserver':
                return '#f4b000';
            case 'sqlite':
                return '#8fd14f';
            case 'mongodb':
                return '#56c25f';
            case 'redis':
                return '#e3362d';
            case 'mariadb':
                return '#c9c2ba';
            case 'docker':
                return '#2496ed';
            case 'ssh':
                return '#9ca3af';
            case 'azureblob':
            case 's3':
                return '#38bdf8';
            case 'elasticsearch':
                return '#facc15';
            default:
                return '#b7c6d7';
        }
    }

    sourceGlyphFor(kind: string): string {
        switch (kind) {
            case 'postgres':
            case 'mysql':
            case 'sqlserver':
            case 'sqlite':
            case 'mongodb':
            case 'redis':
            case 'mariadb':
                return this.glyphFor(kind);
            case 's3':
            case 'azureblob':
                return 'cloud-fill';
            case 'ssh':
                return 'terminal-fill';
            case 'docker':
                return 'box-seam-fill';
            case 'elasticsearch':
                return 'search';
            default:
                return 'database-fill';
        }
    }
}
