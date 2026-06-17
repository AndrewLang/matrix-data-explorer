export interface GeneralSettings {
    language: string;
    onStart: string;
    showWelcomePage: boolean;
    checkForUpdates: boolean;
    startMinimized: boolean;
}

export interface AppearanceSettings {
    theme: string;
    density: string;
    showTrayIcon: boolean;
}

export interface WorkspaceSettings {
    directory: string;
    restoreTabs: boolean;
    rememberLastSource: boolean;
}

export interface DataSettings {
    queryResultsLimit: number;
    maxCellSizeMb: number;
    useSmartViewers: boolean;
}

export interface Settings {
    general: GeneralSettings;
    appearance: AppearanceSettings;
    workspace: WorkspaceSettings;
    data: DataSettings;
}

export const DEFAULT_SETTINGS: Settings = {
    general: {
        language: 'English',
        onStart: 'openLastWorkspace',
        showWelcomePage: false,
        checkForUpdates: true,
        startMinimized: false,
    },
    appearance: {
        theme: 'Dark',
        density: 'Comfortable',
        showTrayIcon: false,
    },
    workspace: {
        directory: '',
        restoreTabs: true,
        rememberLastSource: true,
    },
    data: {
        queryResultsLimit: 100000,
        maxCellSizeMb: 10,
        useSmartViewers: true,
    },
};
