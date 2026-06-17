import { Injectable } from '@angular/core';
import { format } from 'sql-formatter';

@Injectable({ providedIn: 'root' })
export class SqlFormatterService {
    format(sql: string, dialect: string): string {
        try {
            return format(sql, { language: this.languageFor(dialect), keywordCase: 'upper' });
        } catch {
            return sql;
        }
    }

    private languageFor(dialect: string): 'postgresql' | 'mysql' | 'sqlite' | 'transactsql' | 'sql' {
        switch (dialect) {
            case 'postgres':
                return 'postgresql';
            case 'sqlserver':
                return 'transactsql';
            case 'mysql':
                return 'mysql';
            case 'sqlite':
                return 'sqlite';
            default:
                return 'sql';
        }
    }
}
