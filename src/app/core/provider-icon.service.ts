import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ProviderIconService {
    glyphFor(kind: string): string {
        switch (kind) {
            case 'postgres':
                return 'database';
            case 'sqlserver':
                return 'database-fill';
            case 'mysql':
                return 'database-gear';
            case 'sqlite':
                return 'file-earmark-binary';
            case 'mongodb':
                return 'tree';
            case 'redis':
                return 'hdd-stack';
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
}
