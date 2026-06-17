import { FieldDef, FieldValues } from '../ui/dynamic-form/field-def';

export type ConnectionConfig = FieldValues;

export interface DataSourceSummary {
    id: string;
    name: string;
    kind: string;
    favorite: boolean;
}

export interface NewDataSource {
    name: string;
    kind: string;
    favorite: boolean;
    values: ConnectionConfig;
}

export interface ProviderInfo {
    kind: string;
    displayName: string;
    icon: string;
    schema: FieldDef[];
}
