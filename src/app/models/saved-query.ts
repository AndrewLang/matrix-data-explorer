export interface SavedQuery {
    id: string;
    dataSourceId: string;
    name: string;
    folder: string;
    script: string;
}

export const SAVED_QUERY_FOLDERS = [
    'Favorites',
    'Reports',
    'Monitoring',
    'Maintenance',
    'Scratch',
] as const;

export type SavedQueryFolder = (typeof SAVED_QUERY_FOLDERS)[number];
