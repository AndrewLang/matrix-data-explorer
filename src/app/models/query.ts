export interface ResultColumn {
    name: string;
    dataType: string;
}

export interface QueryStats {
    rowCount: number;
    elapsedMs: number;
}

export interface QueryResult {
    columns: ResultColumn[];
    rows: unknown[][];
    stats: QueryStats;
}
