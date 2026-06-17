export interface QuerySection {
    name: string;
    sql: string;
    line: number;
}

export class QueryScript {
    private static readonly SECTION_MARKER = /^\s*--#\s*(.+?)\s*$/;
    private static readonly VARIABLE_PATTERN = /(?<![:\w]):([a-zA-Z_]\w*)/g;

    static sections(script: string): QuerySection[] {
        const lines = script.split('\n');
        const sections: QuerySection[] = [];
        let current: QuerySection = { name: 'Query 1', sql: '', line: 0 };
        let buffer: string[] = [];
        const flush = (): void => {
            current.sql = buffer.join('\n').trim();
            if (current.sql.length) {
                sections.push(current);
            }
            buffer = [];
        };
        lines.forEach((line, index) => {
            const match = QueryScript.SECTION_MARKER.exec(line);
            if (match) {
                flush();
                current = { name: match[1], sql: '', line: index };
                return;
            }
            buffer.push(line);
        });
        flush();
        if (!sections.length) {
            return [{ name: 'Query 1', sql: script.trim(), line: 0 }];
        }
        return sections;
    }

    static sectionAt(script: string, line: number): QuerySection {
        const sections = QueryScript.sections(script);
        let active = sections[0];
        for (const section of sections) {
            if (section.line <= line) {
                active = section;
            }
        }
        return active;
    }

    static variables(script: string): string[] {
        const names = new Set<string>();
        let match: RegExpExecArray | null;
        QueryScript.VARIABLE_PATTERN.lastIndex = 0;
        while ((match = QueryScript.VARIABLE_PATTERN.exec(script)) !== null) {
            names.add(match[1]);
        }
        return [...names];
    }

    static bind(script: string, values: Record<string, string>): string {
        return script.replace(QueryScript.VARIABLE_PATTERN, (whole, name: string) => {
            const value = values[name];
            return value === undefined ? whole : QueryScript.quote(value);
        });
    }

    private static quote(value: string): string {
        if (/^-?\d+(\.\d+)?$/.test(value)) {
            return value;
        }
        return `'${value.replace(/'/g, "''")}'`;
    }
}
