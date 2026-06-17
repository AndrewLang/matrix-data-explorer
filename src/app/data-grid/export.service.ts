import { Injectable } from '@angular/core';

import { ResultColumn } from '../models/query';

export type ExportFormat = 'csv' | 'json';

@Injectable({ providedIn: 'root' })
export class ExportService {
    exportResult(
        format: ExportFormat,
        filename: string,
        columns: ResultColumn[],
        rows: unknown[][],
    ): void {
        const content =
            format === 'csv'
                ? this.toCsv(columns, rows)
                : this.toJson(columns, rows);
        const mime = format === 'csv' ? 'text/csv' : 'application/json';
        this.download(`${filename}.${format}`, content, mime);
    }

    private toCsv(columns: ResultColumn[], rows: unknown[][]): string {
        const header = columns.map((column) => this.csvCell(column.name)).join(',');
        const body = rows.map((row) => row.map((cell) => this.csvCell(this.render(cell))).join(','));
        return [header, ...body].join('\r\n');
    }

    private toJson(columns: ResultColumn[], rows: unknown[][]): string {
        const records = rows.map((row) => {
            const record: Record<string, unknown> = {};
            columns.forEach((column, index) => {
                record[column.name] = row[index] ?? null;
            });
            return record;
        });
        return JSON.stringify(records, null, 2);
    }

    private csvCell(value: string): string {
        if (/[",\r\n]/.test(value)) {
            return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
    }

    private render(value: unknown): string {
        if (value === null || value === undefined) {
            return '';
        }
        if (typeof value === 'object') {
            return JSON.stringify(value);
        }
        return String(value);
    }

    private download(filename: string, content: string, mime: string): void {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
    }
}
